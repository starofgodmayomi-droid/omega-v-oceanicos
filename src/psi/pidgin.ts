import { ORIGIN_T0, tensorDimension } from '../sigma/kai.ts';

/**
 * Ψ — Pidgin & Standard English cultural clarity + cross-runtime tensor translation helper.
 * Preserves warmth without turning symbolic expression into technical authority.
 */
export function frameHumanMessage(pidginWarmth: string, formalAudit: string): {
  warmth: string;
  audit: string;
  boundary: 'SYMBOL_NOT_PROOF';
} {
  return {
    warmth: pidginWarmth.trim(),
    audit: formalAudit.trim(),
    boundary: 'SYMBOL_NOT_PROOF',
  };
}

export function translateTensorState(
  n: number,
  source: 'BRAIN_8088' | 'OLLAMA_11434' | 'NUMPY_DETERMINISTIC' = 'NUMPY_DETERMINISTIC',
): {
  source: 'BRAIN_8088' | 'OLLAMA_11434' | 'NUMPY_DETERMINISTIC';
  n: number;
  dimension: number;
  originT0: 0;
  belvilleCipherSeed: 6;
  synchronized: boolean;
} {
  const dimension = tensorDimension(n);
  return {
    source,
    n,
    dimension,
    originT0: ORIGIN_T0,
    belvilleCipherSeed: 6 as const,
    synchronized: n === 4 ? dimension === 1536 : true,
  };
}
