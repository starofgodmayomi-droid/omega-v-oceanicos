/**
 * Pidgin voice for an attested floor.
 * The number comes from Σ, which re-exports the law. This file does not invent a formula.
 */
import { pathToFileURL } from "node:url";
import { expectedChecksum } from "../Σ/kai.ts";

const ATTESTED_FLOOR = new Map<number, number>([
  [4, 1536],
  [6, 12960],
  [8, 57344],
]);

export interface PidginFloor {
  n: number;
  checksum: number;
  attested: boolean;
  status: "VERIFIED" | "UNKNOWN";
  pidgin: string;
}

export function speakPidgin(n: number): PidginFloor {
  if (!ATTESTED_FLOOR.has(n)) {
    return {
      n,
      checksum: 0,
      attested: false,
      status: "UNKNOWN",
      pidgin: "Oga, that N no dey for the floor. I no go cook number.",
    };
  }
  const checksum = expectedChecksum(n);
  const known = ATTESTED_FLOOR.get(n);
  if (checksum !== known) {
    return {
      n,
      checksum,
      attested: false,
      status: "UNKNOWN",
      pidgin: `Oga, the shield return ${checksum}, but the attested floor for N=${n} na ${known}. I no go call am VERIFIED.`,
    };
  }
  return {
    n,
    checksum,
    attested: true,
    status: "VERIFIED",
    pidgin: `My guy, N=${n} hold. Checksum na ${checksum}. Law be 2·N⁴·(N-1). T[0,0,0,0] na zero, no be one.`,
  };
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (direct) {
  process.stdout.write(`${JSON.stringify(speakPidgin(4))}\n`);
}
