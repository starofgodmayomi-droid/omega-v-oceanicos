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
  model8b: 'UNKNOWN';
  layers: readonly OmiCanopyRead[];
  product: 'STAGED_ONLY' | 'UNKNOWN';
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  evidenceBoundary: string;
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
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

/**
 * Fold the three canopy files into one wave.
 * OBSERVED means those files were read. It does not mean an 8B model ran,
 * and it does not verify spirit, body, or soul.
 */
export function foldOmiWave(layers: readonly OmiCanopyRead[]): OmiWave {
  const byId = new Map(layers.map((layer) => [layer.id, layer]));
  const ordered = OMI_CANOPY.map((layer) => byId.get(layer.id) ?? {
    id: layer.id,
    path: layer.path,
    fileState: 'UNKNOWN' as const,
    sha256: null,
  });
  const complete = ordered.every((layer) => layer.fileState === 'OBSERVED' && layer.sha256);
  return {
    id: OMI_WAVE_ID,
    name: '8B Omi Wave',
    canopy: 'Spirit ⊗ Body ⊗ Soul',
    beats: OMI_BEATS,
    status: complete ? 'OBSERVED' : 'UNKNOWN',
    model8b: 'UNKNOWN',
    layers: ordered,
    product: complete ? 'STAGED_ONLY' : 'UNKNOWN',
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    evidenceBoundary:
      '8B names this wave. It is not an observed parameter count. A file hash is not a living spirit, a running body, or a verified soul.',
  };
}
