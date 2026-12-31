import { createHash } from 'node:crypto';
import { closeSync, constants, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';
import type { ConnectorObservationResult, ConnectorRealityStatus } from './connector-observation.js';

export const CONNECTOR_OBSERVATION_GENESIS = 'omega-connector-observation-genesis-v1';
const MAX_JOURNAL_ENTRIES = 5000;
const STATUSES: readonly ConnectorRealityStatus[] = ['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED'];

export interface ConnectorObservationJournalEntry {
  readonly kind: 'OMEGA_CONNECTOR_OBSERVATION';
  readonly connectorId: string;
  readonly system: string;
  readonly observation: ConnectorObservationResult;
  readonly sequence: number;
  readonly previousHash: string;
  readonly hash: string;
  readonly limitation: 'local-hash-chain-is-not-deployment-health-or-live-github';
}

export interface ConnectorObservationStore {
  append(connectorId: string, system: string, observation: ConnectorObservationResult): ConnectorObservationJournalEntry;
  all(): readonly ConnectorObservationJournalEntry[];
  verifyIntegrity(): boolean;
}

const hashEntry = (entry: Omit<ConnectorObservationJournalEntry, 'hash'>): string =>
  createHash('sha256').update(JSON.stringify(entry)).digest('hex');

const sanitizeScalar = (value: string, maxLength = 512): string => {
  let out = '';
  const bounded = value.slice(0, maxLength * 2);
  for (let i = 0; i < bounded.length; i += 1) {
    const code = bounded.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      out += ' ';
    } else {
      out += String.fromCharCode(code);
    }
  }
  return out.trim().slice(0, maxLength);
};

const normalizeObservation = (observation: ConnectorObservationResult): ConnectorObservationResult => {
  const decision = observation.admission?.decision === 'ADMIT' ? 'ADMIT' : 'DENY';
  const admitted = Boolean(observation.admission?.admitted);
  const issues = Array.isArray(observation.issues)
    ? observation.issues.slice(0, 32).map((issue) => sanitizeScalar(String(issue), 256))
    : [];
  const admissionIssues = Array.isArray(observation.admission?.issues)
    ? observation.admission.issues.slice(0, 32).map((issue) => sanitizeScalar(String(issue), 256))
    : [];
  const actual = typeof observation.actualObservation === 'string'
    ? sanitizeScalar(observation.actualObservation, 1024)
    : undefined;
  return {
    admission: {
      decision,
      admitted,
      issues: admissionIssues,
    },
    status: observation.status,
    authorized: Boolean(observation.authorized),
    executed: Boolean(observation.executed),
    observed: Boolean(observation.observed),
    expectedObservation: sanitizeScalar(String(observation.expectedObservation ?? ''), 512),
    ...(actual ? { actualObservation: actual } : {}),
    evidence: sanitizeScalar(String(observation.evidence ?? ''), 128),
    issues,
    observedAt: sanitizeScalar(String(observation.observedAt ?? ''), 64),
    verificationScope: 'admitted-connector-observation-only',
  };
};

/**
 * Local append-only JSONL journal for admitted-connector observations.
 * This is provenance, not the MINI silicon-yield ledger and not live GitHub.
 */
export class FileConnectorObservationStore implements ConnectorObservationStore {
  private entries: ConnectorObservationJournalEntry[];
  private integrity = true;
  private readonly persist: boolean;

  constructor(private readonly path: string) {
    this.persist = path !== ':memory:';
    this.entries = this.persist ? this.load() : [];
  }

  append(
    connectorId: string,
    system: string,
    observation: ConnectorObservationResult,
  ): ConnectorObservationJournalEntry {
    if (!this.integrity) throw new Error('connector observation journal integrity is degraded');
    if (!connectorId.trim() || !system.trim()) {
      throw new Error('connector observation journal requires connectorId and system');
    }
    if (!STATUSES.includes(observation.status)) {
      throw new Error('connector observation journal rejects unknown status values');
    }
    if (this.entries.length >= MAX_JOURNAL_ENTRIES) {
      throw new Error('connector observation journal capacity exhausted');
    }

    const normalizedConnectorId = sanitizeScalar(connectorId, 256);
    const normalizedSystem = sanitizeScalar(system, 256);
    const normalizedObservation = normalizeObservation(observation);
    const previousHash = this.entries.at(-1)?.hash ?? CONNECTOR_OBSERVATION_GENESIS;
    const unsigned: Omit<ConnectorObservationJournalEntry, 'hash'> = {
      kind: 'OMEGA_CONNECTOR_OBSERVATION',
      connectorId: normalizedConnectorId,
      system: normalizedSystem,
      observation: normalizedObservation,
      sequence: this.entries.length + 1,
      previousHash,
      limitation: 'local-hash-chain-is-not-deployment-health-or-live-github',
    };
    const entry: ConnectorObservationJournalEntry = { ...unsigned, hash: hashEntry(unsigned) };
    if (this.persist) {
      mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 });
      const fd = openSync(this.path, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND, 0o600);
      try {
        writeSync(fd, Buffer.from(`${JSON.stringify(entry)}\n`, 'utf8'));
      } finally {
        closeSync(fd);
      }
    }
    this.entries.push(entry);
    return entry;
  }

  all(): readonly ConnectorObservationJournalEntry[] {
    return [...this.entries];
  }

  verifyIntegrity(): boolean {
    return this.integrity;
  }

  private load(): ConnectorObservationJournalEntry[] {
    let raw: string;
    try {
      raw = readFileSync(this.path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      this.integrity = false;
      return [];
    }

    const loaded: ConnectorObservationJournalEntry[] = [];
    let previousHash = CONNECTOR_OBSERVATION_GENESIS;
    try {
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue;
        const parsed = JSON.parse(line) as ConnectorObservationJournalEntry;
        const { hash, ...unsigned } = parsed;
        if (
          parsed.kind !== 'OMEGA_CONNECTOR_OBSERVATION' ||
          parsed.sequence !== loaded.length + 1 ||
          parsed.previousHash !== previousHash ||
          typeof parsed.connectorId !== 'string' ||
          typeof parsed.system !== 'string' ||
          !STATUSES.includes(parsed.observation?.status) ||
          parsed.limitation !== 'local-hash-chain-is-not-deployment-health-or-live-github' ||
          hashEntry(unsigned) !== hash
        ) {
          throw new Error('connector observation journal integrity check failed');
        }
        loaded.push(parsed);
        previousHash = parsed.hash;
      }
      this.integrity = true;
      return loaded;
    } catch {
      this.integrity = false;
      return loaded;
    }
  }
}
