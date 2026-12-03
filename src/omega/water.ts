export const WATER_SPIRAL_STAGES = [
  'OBSERVE',
  'REFLECT',
  'DISTINGUISH',
  'RECONCILE',
  'RETURN',
] as const;

export type WaterSpiralStage = (typeof WATER_SPIRAL_STAGES)[number];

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
