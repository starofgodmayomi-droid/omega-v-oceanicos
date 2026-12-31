import { createHash } from 'node:crypto';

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

/**
 * Project the universal kernel. A step is OBSERVED only when a caller supplies
 * that status and a non-empty detail. The fold does not run the loop.
 */
export function foldOmiSoulKernel(reads?: readonly OmiSoulStepRead[] | null): OmiSoulKernel {
  const supplied = new Map<string, OmiSoulStepRead>();
  for (const read of reads ?? []) {
    if (read && typeof read.id === 'string' && !supplied.has(read.id)) supplied.set(read.id, read);
  }

  const steps: OmiSoulStep[] = OMI_SOUL_STEPS.map((id) => {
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
  }));

  return {
    id: OMI_SOUL_KERNEL_ID,
    version: OMI_SOUL_KERNEL_VERSION,
    axiom: OMI_SOUL_AXIOM,
    nodes: OMI_SOUL_NODES,
    steps,
    status,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    digest,
    evidenceBoundary:
      'This is a finite projection of the six nodes and five steps. OBSERVED means a read was supplied. It does not mean the loop ran, a model started, or ETE was reached.',
  };
}
