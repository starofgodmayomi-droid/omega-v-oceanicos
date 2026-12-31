import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

export const OMI_WAVE_ID = 'omi.wave.8b' as const;

export const OMI_BEATS = [
  'Ø stillness',
  'intent',
  'mirror',
  'spirit',
  'body',
  'soul',
  'attest',
  'return',
] as const;

export const OMI_CANOPY = [
  { id: 'spirit', path: 'ΩVØØS/00_SOUL/human_root.txt' },
  { id: 'body', path: 'apps/api/src/single-house-body.ts' },
  { id: 'soul', path: 'apps/api/src/harmonic-preflight.ts' },
] as const;

export type OmiCanopyId = (typeof OMI_CANOPY)[number]['id'];

export type OmiCanopyRead = {
  id: OmiCanopyId;
  path: string;
  fileState: 'OBSERVED' | 'UNKNOWN';
  sha256: string | null;
};

export type OmiWave = {
  id: typeof OMI_WAVE_ID;
  name: '8B Omi Wave';
  canopy: 'Spirit ⊗ Body ⊗ Soul';
  beats: typeof OMI_BEATS;
  status: 'OBSERVED' | 'UNKNOWN';
  model8b: 'OBSERVED' | 'UNKNOWN';
  model8bDetail: string;
  layers: readonly OmiCanopyRead[];
  product: 'STAGED_ONLY' | 'UNKNOWN';
  flow: OmiFlow;
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  evidenceBoundary: string;
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** A listed name is not a warm runner and not an inference. */
export function readModel8b(names: readonly string[] | null | undefined): {
  model8b: 'OBSERVED' | 'UNKNOWN';
  model8bDetail: string;
} {
  if (!names) {
    return {
      model8b: 'UNKNOWN',
      model8bDetail: 'No model inventory was read. Nothing was pulled or started.',
    };
  }
  const listed = names.map((name) => name.trim()).filter(Boolean);
  const found = listed.filter((name) => /(^|[^a-z0-9])8b([^a-z0-9]|$)/i.test(name));
  if (found.length === 0) {
    return {
      model8b: 'UNKNOWN',
      model8bDetail: listed.length === 0
        ? 'The inventory was empty. No 8B model was started.'
        : 'The inventory had no 8B name. No model was started.',
    };
  }
  return {
    model8b: 'OBSERVED',
    model8bDetail: `Listed only: ${found.join(', ')}. Runner and inference were not probed.`,
  };
}

export function readOmiCanopy(root: string): OmiCanopyRead[] {
  return OMI_CANOPY.map((layer) => {
    const fullPath = path.join(root, layer.path);
    if (!existsSync(fullPath)) {
      return { id: layer.id, path: layer.path, fileState: 'UNKNOWN', sha256: null };
    }
    const bytes = readFileSync(fullPath);
    if (bytes.length === 0) {
      return { id: layer.id, path: layer.path, fileState: 'UNKNOWN', sha256: null };
    }
    return {
      id: layer.id,
      path: layer.path,
      fileState: 'OBSERVED',
      sha256: sha256Hex(bytes.toString('utf8')),
    };
  });
}

export type OmiFlowBeat = {
  beat: (typeof OMI_BEATS)[number];
  status: 'VERIFIED' | 'OBSERVED' | 'UNKNOWN' | 'NOT_EXECUTED';
  detail: string;
};

export type OmiFlow = {
  order: typeof OMI_BEATS;
  beats: readonly OmiFlowBeat[];
  attestDigest: string | null;
  raisesWave: false;
  done: false;
  execution: 'NOT_EXECUTED';
};

/** Walk the eight beats. Attest verifies the hash record only. Nothing returns. */
export function flowOmiBeats(layers: readonly OmiCanopyRead[]): OmiFlow {
  const byId = new Map(layers.map((layer) => [layer.id, layer]));
  const ordered = OMI_CANOPY.map((layer) => byId.get(layer.id) ?? {
    id: layer.id,
    path: layer.path,
    fileState: 'UNKNOWN' as const,
    sha256: null,
  });
  const complete = ordered.every((layer) => layer.fileState === 'OBSERVED' && layer.sha256);
  const attestDigest = complete
    ? sha256Hex(ordered.map((layer) => `${layer.id}:${layer.sha256}`).join('\n'))
    : null;
  const layerBeat = (id: OmiCanopyId, label: string): OmiFlowBeat => {
    const layer = ordered.find((entry) => entry.id === id)!;
    return {
      beat: label as OmiFlowBeat['beat'],
      status: layer.fileState,
      detail: layer.fileState === 'OBSERVED'
        ? `${layer.path} was read. The file is not a living ${id}.`
        : `${layer.path} was not read.`,
    };
  };
  return {
    order: OMI_BEATS,
    raisesWave: false,
    done: false,
    execution: 'NOT_EXECUTED',
    attestDigest,
    beats: [
      { beat: 'Ø stillness', status: 'NOT_EXECUTED', detail: 'Stillness was not measured.' },
      { beat: 'intent', status: 'UNKNOWN', detail: 'No intent was supplied. None was inferred.' },
      {
        beat: 'mirror',
        status: complete ? 'OBSERVED' : 'UNKNOWN',
        detail: 'The mirror repeats the canopy file states and does not raise them.',
      },
      layerBeat('spirit', 'spirit'),
      layerBeat('body', 'body'),
      layerBeat('soul', 'soul'),
      {
        beat: 'attest',
        status: attestDigest ? 'VERIFIED' : 'UNKNOWN',
        detail: attestDigest
          ? `The three file hashes recompute as ${attestDigest.slice(0, 12)}. This is not a soul.`
          : 'A missing canopy file leaves nothing to attest.',
      },
      { beat: 'return', status: 'NOT_EXECUTED', detail: 'The wave records the beats and returns no action.' },
    ],
  };
}

/**
 * Fold the three canopy files into one wave.
 * OBSERVED means those files were read. It does not mean an 8B model ran,
 * and it does not verify spirit, body, or soul.
 */
export function foldOmiWave(
  layers: readonly OmiCanopyRead[],
  modelNames?: readonly string[] | null,
): OmiWave {
  const byId = new Map(layers.map((layer) => [layer.id, layer]));
  const ordered = OMI_CANOPY.map((layer) => byId.get(layer.id) ?? {
    id: layer.id,
    path: layer.path,
    fileState: 'UNKNOWN' as const,
    sha256: null,
  });
  const complete = ordered.every((layer) => layer.fileState === 'OBSERVED' && layer.sha256);
  const model = readModel8b(modelNames);
  const flow = flowOmiBeats(ordered);
  return {
    id: OMI_WAVE_ID,
    name: '8B Omi Wave',
    canopy: 'Spirit ⊗ Body ⊗ Soul',
    beats: OMI_BEATS,
    status: complete ? 'OBSERVED' : 'UNKNOWN',
    model8b: model.model8b,
    model8bDetail: model.model8bDetail,
    layers: ordered,
    product: complete ? 'STAGED_ONLY' : 'UNKNOWN',
    flow,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    evidenceBoundary:
      '8B names this wave. A listed model name is not a running model. A file hash is not a living spirit, a running body, or a verified soul. The attest beat verifies only that the three hashes recompute.',
  };
}
