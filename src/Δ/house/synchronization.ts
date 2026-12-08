/**
 * Continuum boundary from the House root.
 * +11:11 marks this pass. It is not a clock reading and not a port check.
 * The filename spelling is synchronization. "syncronazation" was the request.
 */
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
