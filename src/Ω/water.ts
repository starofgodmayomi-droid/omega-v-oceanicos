/**
 * Ω WATER — conscious interface & synchronized flow layer (:3000 read-only reflection).
 * Water reset in Belville = Flow in Oceanicos = same water.
 */
export const SPIRAL_LAW =
  "Each step contains all steps. Every end is a new beginning. Every becoming is a returning." as const;

export const WATER_RESET_EQUALS_FLOW = true as const;

export interface WaterFlowState {
  readonly layer: "Ω";
  readonly surface: "OCEANICOS_WATER_FLOW";
  readonly port: 3000;
  readonly originT0: 0;
  readonly law: typeof SPIRAL_LAW;
  readonly readOnly: true;
  readonly resetEqualsFlow: true;
  readonly reflectionHash: string;
}

export function syncWaterFlow(reflectionHash = ""): WaterFlowState {
  return {
    layer: "Ω",
    surface: "OCEANICOS_WATER_FLOW",
    port: 3000,
    originT0: 0,
    law: SPIRAL_LAW,
    readOnly: true,
    resetEqualsFlow: WATER_RESET_EQUALS_FLOW,
    reflectionHash,
  };
}
