/**
 * Continuum boundary from the House root.
 * +11:11 marks this pass. It is not a clock reading and not a port check.
 * The filename spelling is synchronization. "syncronazation" was the request.
 */
import { connect } from "node:net";
import { HOUSE, MARK, STUDIO, humanRoot } from "../human-root.ts";

export interface HouseObservation {
  readonly house: string;
  readonly mark: string;
  readonly status: string;
}

export interface HouseSynchronization {
  readonly boundary: "+11:11";
  readonly scope: "name";
  readonly status: "VERIFIED" | "DIVERGENT";
  readonly house: typeof HOUSE;
  readonly mark: typeof MARK;
  readonly studio: typeof STUDIO;
  readonly entityStatus: string;
  readonly intent: "OBSERVED" | "UNKNOWN";
  readonly ports: "NOT_EXECUTED";
  readonly cognition: "NOT_EXECUTED";
  readonly next: string;
}

export function synchronizeHouse(
  observed: HouseObservation,
  env: NodeJS.ProcessEnv = {},
): HouseSynchronization {
  const root = humanRoot(env);
  const namesAgree = observed.house === HOUSE && observed.mark === MARK && root.house === HOUSE;
  const partial = observed.status === "PARTIAL_SYNC";
  const status = namesAgree && partial ? "VERIFIED" : "DIVERGENT";
  return {
    boundary: "+11:11",
    scope: "name",
    status,
    house: HOUSE,
    mark: MARK,
    studio: STUDIO,
    entityStatus: observed.status,
    intent: root.status,
    ports: "NOT_EXECUTED",
    cognition: "NOT_EXECUTED",
    next: status === "VERIFIED"
      ? "House name matches the root. Ports and cognition were not run."
      : "House root and the observed map do not agree, or the map claims more than PARTIAL_SYNC.",
  };
}

export const HOUSE_PORTS = Object.freeze([
  { name: "companion", port: 8088 },
  { name: "spine", port: 5000 },
  { name: "ollama", port: 11434 },
  { name: "mirror", port: 3000 },
] as const);

export interface HousePortObservation {
  readonly scope: "tcp";
  readonly status: "PARTIAL_SYNC" | "FULL_LISTEN";
  readonly attestation: "NOT_EXECUTED";
  readonly cognition: "NOT_EXECUTED";
  readonly ports: readonly { name: string; port: number; state: "LISTEN" | "CLOSED" }[];
  readonly next: string;
}

/** TCP only. FULL_LISTEN is not a checksum and not TOTAL_SYNC. */
export async function observeHousePorts(
  probe: (port: number) => Promise<boolean>,
): Promise<HousePortObservation> {
  const ports = [];
  for (const entry of HOUSE_PORTS) {
    const open = await probe(entry.port);
    ports.push({ name: entry.name, port: entry.port, state: open ? "LISTEN" as const : "CLOSED" as const });
  }
  const status = ports.every((item) => item.state === "LISTEN") ? "FULL_LISTEN" as const : "PARTIAL_SYNC" as const;
  return {
    scope: "tcp",
    status,
    attestation: "NOT_EXECUTED",
    cognition: "NOT_EXECUTED",
    ports,
    next: "A listening port is not a checksum. Fetch /tensor/4 and recompute before calling the companion VERIFIED.",
  };
}

export function probeTcp(port: number, timeoutMs = 400): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host: "127.0.0.1", port, timeout: timeoutMs });
    let settled = false;
    const finish = (open: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}
