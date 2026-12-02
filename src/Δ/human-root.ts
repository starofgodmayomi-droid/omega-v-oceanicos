/**
 * Δ HUMAN ROOT — terminal.
 * Intent is read. It is not invented.
 * Studio: AVRO HOUSE. Platform: OCEANICOS. Engine: Ω∞v.
 */
export const STUDIO = "AVRO HOUSE";
export const PLATFORM = "OCEANICOS";
export const ENGINE = "Ω∞v";
export const TAGLINE = "REALITY, VERIFIED.";
export const IDENTITY = "(Δ + ∅) = AVRO HOUSE · ATTEST, DON'T ASSERT.";

export type RootStatus = "OBSERVED" | "UNKNOWN";

export interface HumanRoot {
  studio: typeof STUDIO;
  platform: typeof PLATFORM;
  engine: typeof ENGINE;
  tagline: typeof TAGLINE;
  identity: typeof IDENTITY;
  intent: string | null;
  status: RootStatus;
}

export function readHumanIntent(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env.HUMAN_INTENT;
  if (typeof raw !== "string") return null;
  const intent = raw.trim();
  return intent.length > 0 ? intent : null;
}

export function humanRoot(env: NodeJS.ProcessEnv = process.env): HumanRoot {
  const intent = readHumanIntent(env);
  return {
    studio: STUDIO,
    platform: PLATFORM,
    engine: ENGINE,
    tagline: TAGLINE,
    identity: IDENTITY,
    intent,
    status: intent === null ? "UNKNOWN" : "OBSERVED",
  };
}
