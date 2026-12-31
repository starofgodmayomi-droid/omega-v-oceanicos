import * as crypto from 'crypto';

export type DIDSubjectType = 'AGENT' | 'VERIFIER' | 'HUMAN' | 'SERVICE' | 'SYSTEM';

export type DIDCapability =
  'observe:write' | 'verify:execute' | 'attest:sign' | 'governance:vote' | 'admin:all';

export interface DIDDocument {
  did: string;
  type: DIDSubjectType;
  publicKey: string;
  capabilities: DIDCapability[];
  createdAt: string;
  revoked: boolean;
  epoch: number;
}

export interface AuthTokenPayload {
  sub: string;
  iss: string;
  iat: number;
  exp: number;
  capabilities: DIDCapability[];
  nonce: string;
}

export interface TokenVerificationResult {
  valid: boolean;
  subject?: DIDDocument;
  payload?: AuthTokenPayload;
  error?: string;
}

const VALID_SUBJECT_TYPES = new Set<DIDSubjectType>(['AGENT', 'VERIFIER', 'HUMAN', 'SERVICE', 'SYSTEM']);
const VALID_CAPABILITIES = new Set<DIDCapability>([
  'observe:write',
  'verify:execute',
  'attest:sign',
  'governance:vote',
  'admin:all',
]);
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/i;

function timingSafeHexEqual(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (!SHA256_HEX_PATTERN.test(a) || !SHA256_HEX_PATTERN.test(b)) return false;
  const bufA = Buffer.from(a.toLowerCase(), 'hex');
  const bufB = Buffer.from(b.toLowerCase(), 'hex');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/**
 * OceanicosAuthEngine: Decentralized Identity (DID), Capability-Based Access Control,
 * and Cryptographic Key Rotation Engine for Ω∞v Oceanicos.
 *
 * ```
 * 💧 Ω∞v ::= DID(Subject) ⇄ Capability ⇄ Token ⇄ Verified Action
 * ```
 */
export class OceanicosAuthEngine {
  private identities: Map<string, DIDDocument> = new Map();
  private secrets: Map<string, string> = new Map(); // did -> secretHash
  private masterSecret: string;

  constructor(masterSecret?: string) {
    const rawSecret = masterSecret ?? process.env.OMEGA_AUTH_MASTER_SECRET;
    const configuredSecret = typeof rawSecret === 'string' ? rawSecret.trim() : '';
    if (configuredSecret.length < 32) {
      throw new Error('OMEGA_AUTH_MASTER_SECRET must be configured with at least 32 non-whitespace characters');
    }
    this.masterSecret = configuredSecret;
    this.bootstrapSystemIdentities();
  }

  private bootstrapSystemIdentities(): void {
    // Bootstrap root system identity
    this.createIdentity(
      'SYSTEM',
      ['admin:all'],
      crypto.randomBytes(32).toString('hex'),
      'did:omega:system:root'
    );
    // Bootstrap verifier identity
    this.createIdentity(
      'VERIFIER',
      ['verify:execute', 'attest:sign'],
      crypto.randomBytes(32).toString('hex'),
      'did:omega:verifier:core'
    );
    // Bootstrap agent swarm identity
    this.createIdentity(
      'AGENT',
      ['observe:write', 'verify:execute'],
      crypto.randomBytes(32).toString('hex'),
      'did:omega:agent:swarm'
    );
  }

  /**
   * Create a new DID identity with capabilities
   */
  public createIdentity(
    type: DIDSubjectType,
    capabilities: DIDCapability[] = ['observe:write'],
    customSecret?: string,
    explicitDid?: string
  ): { did: string; secret: string; document: DIDDocument } {
    if (!VALID_SUBJECT_TYPES.has(type)) {
      throw new Error(`Unsupported DID subject type: ${String(type)}`);
    }
    if (
      !Array.isArray(capabilities) ||
      capabilities.length === 0 ||
      capabilities.some((c) => !VALID_CAPABILITIES.has(c))
    ) {
      throw new Error('capabilities must be a non-empty array of valid DIDCapability values');
    }
    if (customSecret !== undefined && (typeof customSecret !== 'string' || !customSecret.trim())) {
      throw new Error('customSecret must be a non-empty string when provided');
    }
    if (explicitDid !== undefined && (typeof explicitDid !== 'string' || !explicitDid.trim())) {
      throw new Error('explicitDid must be a non-empty string when provided');
    }

    const rawSecret = customSecret || crypto.randomBytes(24).toString('hex');
    const secretHash = this.hashSecret(rawSecret);

    const did =
      explicitDid?.trim() ||
      `did:omega:${type.toLowerCase()}:${crypto.createHash('sha256').update(secretHash).digest('hex').slice(0, 16)}`;

    if (this.identities.has(did)) {
      throw new Error(`DID already exists and cannot be overwritten: ${did}`);
    }

    const publicKey = crypto
      .createHash('sha256')
      .update(`${did}:${secretHash}:${this.masterSecret}`)
      .digest('hex');

    const document: DIDDocument = {
      did,
      type,
      publicKey,
      capabilities: [...new Set(capabilities)],
      createdAt: new Date().toISOString(),
      revoked: false,
      epoch: 1,
    };

    this.identities.set(did, document);
    this.secrets.set(did, secretHash);

    return {
      did,
      secret: rawSecret,
      document,
    };
  }

  /**
   * Issue a signed cryptographic bearer token for a DID
   */
  public issueToken(did: string, secret: string, expiresInMs: number = 3600000): string {
    if (typeof did !== 'string' || !did.trim()) {
      throw new Error('DID must be a non-empty string');
    }
    if (typeof secret !== 'string' || !secret.trim()) {
      throw new Error('Authentication Failed: secret must be a non-empty string');
    }
    if (typeof expiresInMs !== 'number' || !Number.isFinite(expiresInMs)) {
      throw new Error('expiresInMs must be a finite number');
    }

    const doc = this.identities.get(did);
    if (!doc) {
      throw new Error(`DID not found: ${did}`);
    }
    if (doc.revoked) {
      throw new Error(`DID is revoked: ${did}`);
    }

    const secretHash = this.hashSecret(secret);
    if (!timingSafeHexEqual(this.secrets.get(did), secretHash)) {
      throw new Error('Authentication Failed: Invalid secret for DID');
    }

    const now = Date.now();
    const payload: AuthTokenPayload = {
      sub: did,
      iss: 'omega-v-auth',
      iat: now,
      exp: now + expiresInMs,
      capabilities: doc.capabilities,
      nonce: crypto.randomBytes(8).toString('hex'),
    };

    const serializedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = this.signPayload(serializedPayload, secretHash);

    return `Ω∞v-TOKEN-v1.${serializedPayload}.${signature}`;
  }

  /**
   * Verify an incoming bearer token and enforce capabilities
   */
  public verifyToken(token: string, requiredCapability?: DIDCapability): TokenVerificationResult {
    if (typeof token !== 'string' || !token.startsWith('Ω∞v-TOKEN-v1.')) {
      return { valid: false, error: 'Malformed or missing Ω∞v token' };
    }
    if (requiredCapability !== undefined && !VALID_CAPABILITIES.has(requiredCapability)) {
      return { valid: false, error: `Invalid required capability: ${String(requiredCapability)}` };
    }

    const parts = token.split('.');
    if (parts.length !== 3) {
      return { valid: false, error: 'Invalid token structure' };
    }

    const [, payloadBase64, signature] = parts;
    let payload: AuthTokenPayload;

    try {
      const decoded = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8')) as unknown;
      if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
        return { valid: false, error: 'Failed to decode token payload' };
      }
      payload = decoded as AuthTokenPayload;
    } catch {
      return { valid: false, error: 'Failed to decode token payload' };
    }

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub.trim() ||
      payload.iss !== 'omega-v-auth' ||
      typeof payload.iat !== 'number' ||
      !Number.isFinite(payload.iat) ||
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      typeof payload.nonce !== 'string' ||
      !payload.nonce.trim() ||
      !Array.isArray(payload.capabilities)
    ) {
      return { valid: false, error: 'Invalid token claims' };
    }

    // Retrieve DID document & credentials first so signature is authenticated before leaking state.
    const doc = this.identities.get(payload.sub);
    if (!doc) {
      return { valid: false, error: 'DID not found' };
    }
    const secretHash = this.secrets.get(payload.sub);
    if (!secretHash) {
      return { valid: false, error: 'DID credentials not found' };
    }

    const expectedSignature = this.signPayload(payloadBase64, secretHash);
    if (!timingSafeHexEqual(signature, expectedSignature)) {
      return { valid: false, error: 'Invalid token signature' };
    }

    if (doc.revoked) {
      return { valid: false, error: 'DID is revoked', payload, subject: doc };
    }

    // Check expiration only after signature authentication
    if (Date.now() > payload.exp) {
      return { valid: false, error: 'Token expired', payload };
    }

    // Enforce capability if specified
    if (requiredCapability) {
      const hasCapability =
        doc.capabilities.includes('admin:all') || doc.capabilities.includes(requiredCapability);
      if (!hasCapability) {
        return {
          valid: false,
          error: `Insufficient capabilities: requires '${requiredCapability}'`,
          payload,
          subject: doc,
        };
      }
    }

    return {
      valid: true,
      subject: doc,
      payload,
    };
  }

  /**
   * Revoke a DID identity
   */
  public revokeIdentity(did: string): boolean {
    const doc = this.identities.get(did);
    if (!doc) return false;
    doc.revoked = true;
    return true;
  }

  /**
   * Rotate cryptographic secret for a DID identity
   */
  public rotateSecret(did: string, oldSecret: string): string {
    if (typeof oldSecret !== 'string' || !oldSecret.trim()) {
      throw new Error('Rotation Failed: Invalid current secret');
    }
    const doc = this.identities.get(did);
    if (!doc || doc.revoked) {
      throw new Error(`DID not eligible for rotation: ${did}`);
    }

    const oldSecretHash = this.hashSecret(oldSecret);
    if (!timingSafeHexEqual(this.secrets.get(did), oldSecretHash)) {
      throw new Error('Rotation Failed: Invalid current secret');
    }

    const newSecret = crypto.randomBytes(24).toString('hex');
    const newSecretHash = this.hashSecret(newSecret);

    this.secrets.set(did, newSecretHash);
    doc.epoch++;
    doc.publicKey = crypto
      .createHash('sha256')
      .update(`${did}:${newSecretHash}:${this.masterSecret}`)
      .digest('hex');

    return newSecret;
  }

  /**
   * Get DID document by DID string
   */
  public getIdentity(did: string): DIDDocument | null {
    return this.identities.get(did) || null;
  }

  /**
   * List all registered DID documents
   */
  public listIdentities(): DIDDocument[] {
    return Array.from(this.identities.values());
  }

  private hashSecret(secret: string): string {
    return crypto.createHash('sha256').update(`${secret}:${this.masterSecret}`).digest('hex');
  }

  private signPayload(payloadBase64: string, secretHash: string): string {
    return crypto
      .createHmac('sha256', `${secretHash}:${this.masterSecret}`)
      .update(payloadBase64)
      .digest('hex');
  }
}

export default OceanicosAuthEngine;
