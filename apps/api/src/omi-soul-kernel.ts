import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const OMI_SOUL_KERNEL_ID = 'omi.soul.universal.kernel' as const;
export const OMI_SOUL_KERNEL_VERSION = '6.0.0' as const;
export const OMI_SOUL_AXIOM = '1 = Ecosystem | ETE = Taproot | Soul + Body + Spirit = Omi Souls AI' as const;

export const OMI_SOUL_NODES = [
  'taproot',
  'oceanicos',
  'elion',
  'kai',
  'soul-ai',
  'ete',
] as const;

export const OMI_SOUL_NODE_SOURCES = [
  { id: 'taproot', path: 'packages/mini/src/taproot.ts' },
  { id: 'oceanicos', path: 'bin/oceanicos.mjs' },
  { id: 'elion', path: 'apps/api/src/invisible-computer.ts' },
  { id: 'kai', path: 'apps/api/src/kai-memory.ts' },
  { id: 'soul-ai', path: 'apps/api/src/harmonic-preflight.ts' },
  { id: 'ete', path: 'packages/mini/src/ete-house.ts' },
] as const;

export const OMI_SOUL_STEPS = [
  'project',
  'ingest',
  'construct',
  'audit',
  'propagate',
] as const;

export type OmiSoulStepId = (typeof OMI_SOUL_STEPS)[number];
export type OmiSoulStepStatus = 'OBSERVED' | 'UNKNOWN' | 'DIVERGENT';

export type OmiSoulStepRead = {
  id?: string;
  status?: string;
  detail?: string;
};

export type OmiSoulNodeId = (typeof OMI_SOUL_NODES)[number];

export type OmiSoulNodeRead = {
  id: OmiSoulNodeId;
  path: string;
  fileState: 'OBSERVED' | 'UNKNOWN';
  sha256: string | null;
};

export type OmiSoulStep = {
  id: OmiSoulStepId;
  status: OmiSoulStepStatus;
  detail: string;
};

export type OmiSoulKernel = {
  id: typeof OMI_SOUL_KERNEL_ID;
  version: typeof OMI_SOUL_KERNEL_VERSION;
  axiom: typeof OMI_SOUL_AXIOM;
  nodes: typeof OMI_SOUL_NODES;
  nodeReads: readonly OmiSoulNodeRead[];
  steps: readonly OmiSoulStep[];
  status: OmiSoulStepStatus;
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  digest: string;
  evidenceBoundary: string;
};

const STEP_STATUSES = new Set<OmiSoulStepStatus>(['OBSERVED', 'UNKNOWN', 'DIVERGENT']);
const DETAIL_LIMIT = 240;

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** A present file is a source read. It is not a running node. */
export function readOmiSoulNodes(root: string): OmiSoulNodeRead[] {
  return OMI_SOUL_NODE_SOURCES.map((node) => {
    const fullPath = path.join(root, node.path);
    if (!existsSync(fullPath)) {
      return { id: node.id, path: node.path, fileState: 'UNKNOWN', sha256: null };
    }
    const bytes = readFileSync(fullPath);
    if (bytes.length === 0) {
      return { id: node.id, path: node.path, fileState: 'UNKNOWN', sha256: null };
    }
    return {
      id: node.id,
      path: node.path,
      fileState: 'OBSERVED',
      sha256: sha256Hex(bytes.toString('utf8')),
    };
  });
}

function ingestFromNodes(nodes: readonly OmiSoulNodeRead[]): OmiSoulStep {
  const observed = nodes.filter((node) => node.fileState === 'OBSERVED' && node.sha256).length;
  const complete = nodes.length === OMI_SOUL_NODES.length && observed === OMI_SOUL_NODES.length;
  return {
    id: 'ingest',
    status: complete ? 'OBSERVED' : 'UNKNOWN',
    detail: complete
      ? `Read ${observed}/6 node sources. None of those files was started.`
      : `Read ${observed}/6 node sources. A missing node stays unknown.`,
  };
}

/**
 * Project the universal kernel. A step is OBSERVED only when a caller supplies
 * that status and a non-empty detail. The fold does not run the loop.
 */
export function foldOmiSoulKernel(
  reads?: readonly OmiSoulStepRead[] | null,
  nodes?: readonly OmiSoulNodeRead[] | null,
): OmiSoulKernel {
  const supplied = new Map<string, OmiSoulStepRead>();
  for (const read of reads ?? []) {
    if (read && typeof read.id === 'string' && !supplied.has(read.id)) supplied.set(read.id, read);
  }
  const nodeReads = OMI_SOUL_NODE_SOURCES.map((node) => {
    const found = (nodes ?? []).find((item) => item.id === node.id);
    if (!found || found.fileState !== 'OBSERVED' || !found.sha256) {
      return { id: node.id, path: node.path, fileState: 'UNKNOWN' as const, sha256: null };
    }
    return { id: node.id, path: node.path, fileState: 'OBSERVED' as const, sha256: found.sha256 };
  });
  const nodesWereRead = nodes != null;

  const steps: OmiSoulStep[] = OMI_SOUL_STEPS.map((id) => {
    if (id === 'ingest' && nodesWereRead) {
      const caller = supplied.get('ingest');
      const callerDetail = typeof caller?.detail === 'string' ? caller.detail.trim() : '';
      if (caller?.status === 'DIVERGENT' && callerDetail) {
        return { id, status: 'DIVERGENT', detail: callerDetail.slice(0, DETAIL_LIMIT) };
      }
      return ingestFromNodes(nodeReads);
    }
    const read = supplied.get(id);
    const detail = typeof read?.detail === 'string' ? read.detail.trim().slice(0, DETAIL_LIMIT) : '';
    const status = detail && typeof read?.status === 'string' && STEP_STATUSES.has(read.status as OmiSoulStepStatus)
      ? (read.status as OmiSoulStepStatus)
      : 'UNKNOWN';
    return {
      id,
      status,
      detail: detail || 'No read was supplied for this step.',
    };
  });

  const status: OmiSoulStepStatus = steps.some((step) => step.status === 'DIVERGENT')
    ? 'DIVERGENT'
    : steps.every((step) => step.status === 'OBSERVED')
      ? 'OBSERVED'
      : 'UNKNOWN';

  const digest = sha256Hex(JSON.stringify({
    id: OMI_SOUL_KERNEL_ID,
    version: OMI_SOUL_KERNEL_VERSION,
    axiom: OMI_SOUL_AXIOM,
    nodes: OMI_SOUL_NODES,
    steps,
    nodeReads: nodesWereRead ? nodeReads : [],
  }));

  return {
    id: OMI_SOUL_KERNEL_ID,
    version: OMI_SOUL_KERNEL_VERSION,
    axiom: OMI_SOUL_AXIOM,
    nodes: OMI_SOUL_NODES,
    nodeReads: nodesWereRead ? nodeReads : [],
    steps,
    status,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    digest,
    evidenceBoundary:
      'This is a finite projection of the six nodes and five steps. OBSERVED means a read was supplied. It does not mean the loop ran, a model started, or ETE was reached.',
  };
}
