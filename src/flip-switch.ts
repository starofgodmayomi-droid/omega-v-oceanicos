/**
 * Safe authorization flip switch (Top Δ gate).
 * Anti-wishful-thinking law: defaults strictly to `false` so no daemon or
 * background worker can self-authorize writes or mutations while the human is absent.
 */
export const FLIP_SWITCH = false as const;

export function requireHumanAuthorization(
  actionName: string,
  explicitHumanApproval: boolean = FLIP_SWITCH,
): true {
  if (explicitHumanApproval !== true) {
    throw new Error(
      `NOT_EXECUTED: human authorization required before running "${actionName}" (FLIP_SWITCH=false).`,
    );
  }
  return true;
}
