/**
 * Θ FASTIFY SPINE — :5000 stub.
 * Binds Fastify only when the package resolves. Otherwise node:http.
 * Neither path is VERIFIED. Composio is STUB 0 unless a key is present,
 * and a present key is not a tool count.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";

export const SPINE_PORT = 5000;
const COMPANION_ORIGIN = (process.env.OMEGA_COMPANION_URL ?? "http://127.0.0.1:8088").replace(/\/$/, "");
const ALLOWED = new Set(["4", "6", "8"]);

export interface SpineState {
  layer: "Θ";
  status: "STUB";
  attested: false;
  fastify: "BOUND_STUB" | "NOT_BOUND";
  composio: { status: "STUB" | "KEY_PRESENT"; tools: 0 | "NOT_ENUMERATED"; attested: false };
}

export function spineState(fastifyBound: boolean): SpineState {
  const key = process.env.COMPOSIO_API_KEY;
  const keyed = typeof key === "string" && key.trim().length > 0;
  return {
    layer: "Θ",
    status: "STUB",
    attested: false,
    fastify: fastifyBound ? "BOUND_STUB" : "NOT_BOUND",
    composio: keyed
      ? { status: "KEY_PRESENT", tools: "NOT_ENUMERATED", attested: false }
      : { status: "STUB", tools: 0, attested: false },
  };
}

function send(res: ServerResponse, status: number, body: unknown): void {
  const raw = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(raw);
}

export async function handleSpine(
  method: string,
  path: string,
  fetchImpl: typeof fetch = fetch,
  fastifyBound = false,
): Promise<{ status: number; body: unknown }> {
  if (method !== "GET") return { status: 405, body: { status: "STUB", error: "METHOD" } };
  if (path === "/health") {
    return { status: 200, body: { ...spineState(fastifyBound), port: SPINE_PORT, route: "/health" } };
  }
  if (path === "/mesh") {
    return {
      status: 200,
      body: {
        ...spineState(fastifyBound),
        route: "/mesh",
        note: "Mesh health is a stub. Tool catalogs are not attested here.",
      },
    };
  }
  if (path.startsWith("/tensor/")) {
    const n = path.slice("/tensor/".length).split("/")[0] ?? "";
    if (!ALLOWED.has(n)) {
      return { status: 400, body: { status: "UNKNOWN", error: "UNKNOWN_TENSOR_SIZE", attested: false } };
    }
    try {
      const response = await fetchImpl(`${COMPANION_ORIGIN}/tensor/${n}`, { signal: AbortSignal.timeout(1500) });
      const text = await response.text();
      let upstream: unknown = null;
      try {
        upstream = text ? JSON.parse(text) : null;
      } catch {
        upstream = null;
      }
      if (!response.ok || upstream === null) {
        return {
          status: 502,
          body: { status: "NOT_EXECUTED", attested: false, upstreamStatus: response.status },
        };
      }
      return {
        status: 200,
        body: {
          spine: "STUB",
          attested: false,
          proxied: true,
          upstream: `${COMPANION_ORIGIN}/tensor/${n}`,
          body: upstream,
        },
      };
    } catch (error) {
      return {
        status: 502,
        body: {
          status: "NOT_EXECUTED",
          attested: false,
          error: error instanceof Error ? error.message : "PROBE_FAILED",
        },
      };
    }
  }
  return { status: 404, body: { status: "STUB", error: "NOT_FOUND", attested: false } };
}

export async function startSpine(options: { port?: number; host?: string } = {}): Promise<{ server: Server; state: SpineState }> {
  let fastifyBound = false;
  try {
    await import("fastify");
    fastifyBound = true;
  } catch {
    fastifyBound = false;
  }
  const state = spineState(fastifyBound);
  const port = options.port ?? SPINE_PORT;
  const host = options.host ?? "127.0.0.1";
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const path = (req.url ?? "/").split("?")[0] || "/";
    void handleSpine(req.method ?? "GET", path, fetch, fastifyBound).then((result) => {
      send(res, result.status, result.body);
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(port, host, () => resolve());
  });
  return { server, state };
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (direct) {
  const started = await startSpine();
  process.stdout.write(`${JSON.stringify({ ...started.state, listening: SPINE_PORT })}\n`);
}
