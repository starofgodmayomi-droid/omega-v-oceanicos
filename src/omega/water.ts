export const SPIRAL_LAW =
  'Each step contains all steps. Every end is new beginning. Every becoming is returning.' as const;

export const WATER_SPIRAL_STAGES = [
  'OBSERVE',
  'REFLECT',
  'DISTINGUISH',
  'RECONCILE',
  'RETURN',
] as const;

export type WaterSpiralStage = (typeof WATER_SPIRAL_STAGES)[number];

export function syncReflectionState(stepHash: string): {
  port: 3000;
  layer: 'WATER_SYNC';
  law: typeof SPIRAL_LAW;
  reflectionHash: string;
  readOnly: true;
} {
  return {
    port: 3000 as const,
    layer: 'WATER_SYNC' as const,
    law: SPIRAL_LAW,
    reflectionHash: stepHash,
    readOnly: true as const,
  };
}

export function compressWaterCycle(intent: string): {
  layer: 'Ω';
  intent: string;
  stages: readonly WaterSpiralStage[];
  status: 'UNVERIFIED_LOCAL_CYCLE';
} {
  return {
    layer: 'Ω',
    intent: intent.trim() || 'observe-return',
    stages: WATER_SPIRAL_STAGES,
    status: 'UNVERIFIED_LOCAL_CYCLE',
  };
}
