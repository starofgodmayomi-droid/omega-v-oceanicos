/**
 * Ψ — Pidgin & Standard English cultural clarity helper.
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
