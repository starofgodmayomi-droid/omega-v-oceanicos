/**
 * Δ HUMAN ROOT — terminal.
 * Intent is read. It is not invented.
 * Studio: AVRO HOUSE. Platform: OCEANICOS. Engine: Ω∞v.
 * FLIP = Δ→flesh (human-authorized only; zero autonomous background auto-writes).
 */
export const STUDIO = "AVRO HOUSE";
export const PLATFORM = "OCEANICOS";
export const ENGINE = "Ω∞v";
export const TAGLINE = "REALITY, VERIFIED.";
export const IDENTITY = "(Δ + ∅) = AVRO HOUSE · ATTEST, DON'T ASSERT.";
/** One mark for the mirror and the house. A name, not a port attestation. */
export const MARK = "ΩΔVRØ";
/** Human spelling was "intelegency". The title is a name, not a cognition claim. */
export const HOUSE = "ΩΔVRØ House of Intelligence";
/** Human words for the drop. Not a measurement of possibility, reality, or creativity. */
export const DROP = "Where possibility takes form. Where reality meets creativity. One house. Infinite expressions.";
export const FLIP_SWITCH = false as const;
export const FLIP_MODE = "Δ→flesh human-authorized only" as const;

export type RootStatus = "OBSERVED" | "UNKNOWN";

export interface HumanAuthorization {
  operator: "AVRO_HOUSE";
  authorized: boolean;
  detachmentMode: true;
  timestamp: string;
}

export interface HumanRoot {
  studio: typeof STUDIO;
  platform: typeof PLATFORM;
  engine: typeof ENGINE;
  tagline: typeof TAGLINE;
  identity: typeof IDENTITY;
  flipSwitch: typeof FLIP_SWITCH;
  flipMode: typeof FLIP_MODE;
  house: typeof HOUSE;
  intent: string | null;
  status: RootStatus;
}

export function readHumanIntent(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env.HUMAN_INTENT;
  if (typeof raw !== "string") return null;
  const intent = raw.trim();
  return intent.length > 0 ? intent : null;
}

export function assertHumanAuthorized(auth?: HumanAuthorization): void {
  if (!FLIP_SWITCH || !auth?.authorized) {
    throw new Error("NOT_EXECUTED [Δ/human-root]: Δ→flesh flip requires explicit human authorization.");
  }
}

export function humanRoot(env: NodeJS.ProcessEnv = process.env): HumanRoot {
  const intent = readHumanIntent(env);
  return {
    studio: STUDIO,
    platform: PLATFORM,
    engine: ENGINE,
    tagline: TAGLINE,
    identity: IDENTITY,
    flipSwitch: FLIP_SWITCH,
    flipMode: FLIP_MODE,
    house: HOUSE,
    intent,
    status: intent === null ? "UNKNOWN" : "OBSERVED",
  };
}
