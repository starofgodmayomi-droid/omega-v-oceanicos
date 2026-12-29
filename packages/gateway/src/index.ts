import * as crypto from 'crypto';

// ─── Types ────────────────────────────────────────────────────────────────────

export type RateLimitTier = 'FREE' | 'PRO' | 'ENTERPRISE' | 'SYSTEM';

export interface RateLimitConfig {
  tier: RateLimitTier;
  requestsPerMinute: number;
  burstCapacity: number;
  cooldownSeconds: number;
}

export interface RateLimitState {
  clientId: string;
  tier: RateLimitTier;
  windowStart: number;
  requestCount: number;
  burstCount: number;
  blocked: boolean;
  blockedUntil: number | null;
  lastRequestAt: number;
}

export interface GatewayDecision {
  allowed: boolean;
  clientId: string;
  tier: RateLimitTier;
  remainingRequests: number;
  retryAfterMs: number | null;
  reason: string;
  timestamp: string;
}

export interface AnomalyAlert {
  alertId: string;
  clientId: string;
  type: 'RATE_SPIKE' | 'SIGNATURE_MISMATCH' | 'REPLAY_ATTACK' | 'UNKNOWN_CLIENT';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  detectedAt: string;
}

export interface SignedRequest {
  clientId: string;
  timestamp: string;
  nonce: string;
  signature: string;
  payload?: string;
}

export interface GatewayStats {
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  anomaliesDetected: number;
  activeClients: number;
  avgRequestsPerMinute: number;
}

// ─── Default Tier Limits ──────────────────────────────────────────────────────

const VALID_RATE_LIMIT_TIERS = new Set<RateLimitTier>(['FREE', 'PRO', 'ENTERPRISE', 'SYSTEM']);
const SIGNATURE_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const MAX_CLIENT_ID_CHARS = 128;
const MAX_NONCE_CHARS = 128;
const MAX_AUDIT_HISTORY = 5_000;
const MAX_USED_NONCES = 50_000;

function normalizeGatewayIdentifier(value: unknown, maxChars: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxChars || /[\s:\0]/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

const DEFAULT_TIER_CONFIGS: Record<RateLimitTier, RateLimitConfig> = {
  FREE: { tier: 'FREE', requestsPerMinute: 30, burstCapacity: 5, cooldownSeconds: 60 },
  PRO: { tier: 'PRO', requestsPerMinute: 120, burstCapacity: 20, cooldownSeconds: 30 },
  ENTERPRISE: {
    tier: 'ENTERPRISE',
    requestsPerMinute: 600,
    burstCapacity: 100,
    cooldownSeconds: 10,
  },
  SYSTEM: { tier: 'SYSTEM', requestsPerMinute: 10000, burstCapacity: 1000, cooldownSeconds: 5 },
};

/**
 * OceanicosGatewayEngine: Adaptive Rate Limiter, Request Signing & Anomaly Detection
 *
 * ```
 * 💧 Ω∞v ::= Request → Signature Verify → Rate Check → Anomaly Scan → Allow/Deny → Audit
 * ```
 *
 * Features:
 *   - Sliding-window rate limiting per client with tier-based quotas
 *   - HMAC-SHA256 request signature verification (anti-replay with nonce)
 *   - Anomaly detection: rate spikes, signature mismatches, replay attacks
 *   - Full audit trail of gateway decisions
 */
export class OceanicosGatewayEngine {
  private tierConfigs: Map<RateLimitTier, RateLimitConfig> = new Map();
  private clientStates: Map<string, RateLimitState> = new Map();
  private clientTiers: Map<string, RateLimitTier> = new Map();
  private anomalies: AnomalyAlert[] = [];
  private decisions: GatewayDecision[] = [];
  private usedNonces: Set<string> = new Set();
  private secretKey: string;

  private totalRequests = 0;
  private allowedRequests = 0;
  private blockedRequests = 0;
  private totalAnomaliesDetected = 0;

  constructor(secretKey?: string) {
    const rawSecret = secretKey ?? process.env.OMEGA_GATEWAY_SIGNING_KEY;
    const configuredSecret = typeof rawSecret === 'string' ? rawSecret.trim() : '';
    if (configuredSecret.length < 32) {
      throw new Error('OMEGA_GATEWAY_SIGNING_KEY must be configured with at least 32 non-whitespace characters');
    }
    this.secretKey = configuredSecret;
    // Bootstrap default tier configs
    for (const [tier, config] of Object.entries(DEFAULT_TIER_CONFIGS)) {
      this.tierConfigs.set(tier as RateLimitTier, config);
    }
  }

  private recordAnomaly(alert: Omit<AnomalyAlert, 'alertId' | 'detectedAt'> & { detectedAt?: string }): void {
    this.totalAnomaliesDetected++;
    if (this.anomalies.length >= MAX_AUDIT_HISTORY) {
      this.anomalies.shift();
    }
    this.anomalies.push({
      alertId: `alert-${crypto.randomBytes(4).toString('hex')}`,
      clientId: alert.clientId,
      type: alert.type,
      severity: alert.severity,
      description: alert.description,
      detectedAt: alert.detectedAt ?? new Date().toISOString(),
    });
  }

  private recordDecision(decision: GatewayDecision): GatewayDecision {
    if (this.decisions.length >= MAX_AUDIT_HISTORY) {
      this.decisions.shift();
    }
    this.decisions.push(decision);
    return decision;
  }

  private recordNonce(nonceKey: string): void {
    if (this.usedNonces.size >= MAX_USED_NONCES) {
      const oldest = this.usedNonces.values().next().value;
      if (oldest !== undefined) {
        this.usedNonces.delete(oldest);
      }
    }
    this.usedNonces.add(nonceKey);
  }

  /** Register a client with a specific rate-limit tier */
  public registerClient(clientId: string, tier: RateLimitTier = 'FREE'): RateLimitState {
    const validClientId = normalizeGatewayIdentifier(clientId, MAX_CLIENT_ID_CHARS);
    if (!validClientId) {
      throw new Error('clientId must be a non-empty string without whitespace or delimiter characters');
    }
    if (!VALID_RATE_LIMIT_TIERS.has(tier)) {
      throw new Error(`Unsupported rate limit tier: ${String(tier)}`);
    }
    this.clientTiers.set(validClientId, tier);
    const state: RateLimitState = {
      clientId: validClientId,
      tier,
      windowStart: Date.now(),
      requestCount: 0,
      burstCount: 0,
      blocked: false,
      blockedUntil: null,
      lastRequestAt: Date.now(),
    };
    this.clientStates.set(validClientId, state);
    return state;
  }

  /** Process a gateway request — checks rate limit + anomaly detection */
  public processRequest(clientId: string): GatewayDecision {
    this.totalRequests++;
    const now = Date.now();
    const timestamp = new Date(now).toISOString();
    const validClientId = normalizeGatewayIdentifier(clientId, MAX_CLIENT_ID_CHARS);

    if (!validClientId) {
      this.blockedRequests++;
      return this.recordDecision({
        allowed: false,
        clientId: typeof clientId === 'string' ? clientId.slice(0, MAX_CLIENT_ID_CHARS) : '',
        tier: 'FREE',
        remainingRequests: 0,
        retryAfterMs: null,
        reason: 'Invalid clientId — non-empty identifier without whitespace or ":" required',
        timestamp,
      });
    }

    // Unknown client detection
    if (!this.clientStates.has(validClientId)) {
      this.recordAnomaly({
        clientId: validClientId,
        type: 'UNKNOWN_CLIENT',
        severity: 'MEDIUM',
        description: `Unknown client '${validClientId}' attempted access. Request denied until registered.`,
        detectedAt: timestamp,
      });
      this.blockedRequests++;
      return this.recordDecision({
        allowed: false,
        clientId: validClientId,
        tier: 'FREE',
        remainingRequests: 0,
        retryAfterMs: null,
        reason: 'Unknown client — explicit registration required',
        timestamp,
      });
    }

    const state = this.clientStates.get(validClientId)!;
    const tier = this.clientTiers.get(validClientId) || 'FREE';
    const config = this.tierConfigs.get(tier) || DEFAULT_TIER_CONFIGS.FREE;

    // Check if currently in cooldown
    if (state.blocked && state.blockedUntil && now < state.blockedUntil) {
      this.blockedRequests++;
      return this.recordDecision({
        allowed: false,
        clientId: validClientId,
        tier,
        remainingRequests: 0,
        retryAfterMs: state.blockedUntil - now,
        reason: `Rate limit exceeded. Cooldown active for ${Math.ceil((state.blockedUntil - now) / 1000)}s`,
        timestamp,
      });
    }

    // Reset window if expired
    const windowMs = 60_000; // 1 minute sliding window
    if (now - state.windowStart >= windowMs) {
      state.windowStart = now;
      state.requestCount = 0;
      state.burstCount = 0;
      state.blocked = false;
      state.blockedUntil = null;
    }

    state.requestCount++;
    state.lastRequestAt = now;

    // Burst detection
    const timeSinceWindowStart = now - state.windowStart;
    if (timeSinceWindowStart < 5000 && state.requestCount > config.burstCapacity) {
      state.burstCount++;
    }

    // Rate spike anomaly detection
    if (
      state.requestCount > config.requestsPerMinute * 0.8 &&
      state.requestCount <= config.requestsPerMinute
    ) {
      this.recordAnomaly({
        clientId: validClientId,
        type: 'RATE_SPIKE',
        severity: 'LOW',
        description: `Client '${validClientId}' approaching rate limit (${state.requestCount}/${config.requestsPerMinute} rpm)`,
        detectedAt: timestamp,
      });
    }

    // Enforce rate limit
    if (state.requestCount > config.requestsPerMinute) {
      state.blocked = true;
      state.blockedUntil = now + config.cooldownSeconds * 1000;
      this.blockedRequests++;

      this.recordAnomaly({
        clientId: validClientId,
        type: 'RATE_SPIKE',
        severity: 'HIGH',
        description: `Client '${validClientId}' exceeded rate limit (${state.requestCount}/${config.requestsPerMinute} rpm). Blocking for ${config.cooldownSeconds}s`,
        detectedAt: timestamp,
      });

      return this.recordDecision({
        allowed: false,
        clientId: validClientId,
        tier,
        remainingRequests: 0,
        retryAfterMs: config.cooldownSeconds * 1000,
        reason: `Rate limit exceeded (${config.requestsPerMinute} rpm). Blocked for ${config.cooldownSeconds}s`,
        timestamp,
      });
    }

    // Allow
    this.allowedRequests++;
    const remaining = config.requestsPerMinute - state.requestCount;
    return this.recordDecision({
      allowed: true,
      clientId: validClientId,
      tier,
      remainingRequests: remaining,
      retryAfterMs: null,
      reason: 'Request allowed',
      timestamp,
    });
  }

  /** Sign a request payload with HMAC-SHA256 for verification */
  public signRequest(clientId: string, payload?: string): SignedRequest {
    const validClientId = normalizeGatewayIdentifier(clientId, MAX_CLIENT_ID_CHARS);
    if (!validClientId) {
      throw new Error('clientId must be a non-empty string without whitespace or delimiter characters');
    }
    if (payload !== undefined && typeof payload !== 'string') {
      throw new Error('payload must be a string when provided');
    }
    const timestamp = new Date().toISOString();
    const nonce = crypto.randomBytes(8).toString('hex');
    const data = `${validClientId}:${timestamp}:${nonce}:${payload || ''}`;
    const signature = crypto.createHmac('sha256', this.secretKey).update(data).digest('hex');

    return { clientId: validClientId, timestamp, nonce, signature, payload };
  }

  /** Verify a signed request — detects replay attacks and signature mismatches */
  public verifySignedRequest(signed: SignedRequest): { valid: boolean; reason: string } {
    if (!signed || typeof signed !== 'object') {
      return { valid: false, reason: 'Invalid signed request payload' };
    }
    const validClientId = normalizeGatewayIdentifier(signed.clientId, MAX_CLIENT_ID_CHARS);
    if (!validClientId) {
      return { valid: false, reason: 'Invalid clientId in signed request' };
    }
    const validNonce = normalizeGatewayIdentifier(signed.nonce, MAX_NONCE_CHARS);
    if (!validNonce) {
      return { valid: false, reason: 'Invalid or missing request nonce' };
    }
    if (signed.payload !== undefined && typeof signed.payload !== 'string') {
      return { valid: false, reason: 'Invalid signed request payload type' };
    }
    if (typeof signed.timestamp !== 'string') {
      return { valid: false, reason: 'Invalid request timestamp' };
    }

    const now = Date.now();
    const requestTime = new Date(signed.timestamp).getTime();

    if (!Number.isFinite(requestTime)) {
      return { valid: false, reason: 'Invalid request timestamp' };
    }
    // Reject requests older than 5 minutes or too far in the future.
    if (now - requestTime > 5 * 60 * 1000) {
      return { valid: false, reason: 'Request timestamp too old (>5m)' };
    }
    if (requestTime - now > 30 * 1000) {
      return { valid: false, reason: 'Request timestamp is too far in the future' };
    }

    if (!this.clientStates.has(validClientId)) {
      this.recordAnomaly({
        clientId: validClientId,
        type: 'UNKNOWN_CLIENT',
        severity: 'MEDIUM',
        description: `Unknown client '${validClientId}' presented a signed request. Registration is required.`,
      });
      return { valid: false, reason: 'Unknown client — explicit registration required' };
    }

    // Scope replay defense per client so one client cannot exhaust/poison another's nonces.
    const nonceKey = `${validClientId}\0${validNonce}`;
    if (this.usedNonces.has(nonceKey)) {
      this.recordAnomaly({
        clientId: validClientId,
        type: 'REPLAY_ATTACK',
        severity: 'CRITICAL',
        description: `Replay attack detected — nonce '${validNonce}' already used by client '${validClientId}'`,
      });
      return { valid: false, reason: 'Replay attack — nonce already used' };
    }

    // Require canonical 64-char hex before Buffer.from(..., 'hex') to prevent trailing-garbage truncation.
    if (typeof signed.signature !== 'string' || !SIGNATURE_HEX_PATTERN.test(signed.signature)) {
      this.recordAnomaly({
        clientId: validClientId,
        type: 'SIGNATURE_MISMATCH',
        severity: 'HIGH',
        description: `Malformed or truncated signature on request from '${validClientId}'`,
      });
      return { valid: false, reason: 'Signature mismatch' };
    }

    // Verify HMAC signature
    const data = `${validClientId}:${signed.timestamp}:${validNonce}:${signed.payload || ''}`;
    const expectedSig = crypto.createHmac('sha256', this.secretKey).update(data).digest('hex');

    const actual = Buffer.from(signed.signature, 'hex');
    const expected = Buffer.from(expectedSig, 'hex');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      this.recordAnomaly({
        clientId: validClientId,
        type: 'SIGNATURE_MISMATCH',
        severity: 'HIGH',
        description: `Signature mismatch on request from '${validClientId}'`,
      });
      return { valid: false, reason: 'Signature mismatch' };
    }

    this.recordNonce(nonceKey);
    return { valid: true, reason: 'Signature verified' };
  }

  /** Get all anomaly alerts */
  public getAnomalies(): AnomalyAlert[] {
    return [...this.anomalies];
  }

  /** Get gateway statistics */
  public getStats(): GatewayStats {
    return {
      totalRequests: this.totalRequests,
      allowedRequests: this.allowedRequests,
      blockedRequests: this.blockedRequests,
      anomaliesDetected: this.totalAnomaliesDetected,
      activeClients: this.clientStates.size,
      avgRequestsPerMinute:
        this.totalRequests > 0
          ? Math.round(this.totalRequests / Math.max(1, this.clientStates.size))
          : 0,
    };
  }

  /** Get client state */
  public getClientState(clientId: string): RateLimitState | undefined {
    return this.clientStates.get(clientId);
  }

  /** Get all client states */
  public getAllClients(): RateLimitState[] {
    return Array.from(this.clientStates.values());
  }

  /** Get decision history */
  public getDecisionHistory(): GatewayDecision[] {
    return [...this.decisions];
  }

  /** Get tier configurations */
  public getTierConfigs(): RateLimitConfig[] {
    return Array.from(this.tierConfigs.values());
  }
}

export default OceanicosGatewayEngine;
