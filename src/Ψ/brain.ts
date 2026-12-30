/**
 * Ψ LOCAL BRAIN.
 * :8088 Python/NumPy is the primary floor. :11434 Ollama is optional.
 * Ollama downtime is DEGRADED, not a failed checksum. Tags answering is
 * still not a generation attestation, so this module does not mark it VERIFIED.
 */
import { pathToFileURL } from "node:url";

export type BrainStatus = "VERIFIED" | "DIVERGENT" | "DEGRADED" | "UNKNOWN" | "NOT_EXECUTED";

async function probe(url: string, fetchImpl: typeof fetch): Promise<{ httpStatus: number; body: unknown; error: string | null }> {
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(1500) });
    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return { httpStatus: response.status, body, error: response.ok ? null : `HTTP_${response.status}` };
  } catch (error) {
    const code = error instanceof Error
      ? (typeof error.cause === "object" && error.cause && "code" in error.cause
        ? String((error.cause as { code?: unknown }).code)
        : error.message)
      : "PROBE_FAILED";
    return { httpStatus: 0, body: null, error: code };
  }
}

function checksumOf(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const record = body as { invariants?: { checksum?: unknown }; status?: unknown };
  return typeof record.invariants?.checksum === "number" ? record.invariants.checksum : null;
}

export async function probeBrain(fetchImpl: typeof fetch = fetch): Promise<{
  companion: { status: BrainStatus; checksum: number | null; detail: string | null };
  ollama: { status: "DEGRADED"; fallback: "NumPy-only"; detail: string };
}> {
  const companionUrl = (process.env.OMEGA_COMPANION_URL ?? "http://127.0.0.1:8088").replace(/\/$/, "");
  const ollamaUrl = (process.env.OLLAMA_URL ?? "http://127.0.0.1:11434").replace(/\/$/, "");
  const [companionProbe, ollamaProbe] = await Promise.all([
    probe(`${companionUrl}/tensor/4`, fetchImpl),
    probe(`${ollamaUrl}/api/tags`, fetchImpl),
  ]);
  const checksum = checksumOf(companionProbe.body);
  const companionStatus = companionProbe.body && typeof companionProbe.body === "object"
    ? (companionProbe.body as { status?: unknown }).status
    : null;
  let companion: { status: BrainStatus; checksum: number | null; detail: string | null };
  if (companionProbe.httpStatus === 200 && companionStatus === "VERIFIED" && checksum === 1536) {
    companion = { status: "VERIFIED", checksum, detail: null };
  } else if (companionStatus === "DIVERGENT") {
    companion = { status: "DIVERGENT", checksum, detail: companionProbe.error };
  } else {
    companion = {
      status: "UNKNOWN",
      checksum,
      detail: companionProbe.error ?? "companion tensor was not the attested N=4 floor",
    };
  }
  return {
    companion,
    ollama: {
      status: "DEGRADED",
      fallback: "NumPy-only",
      detail: ollamaProbe.httpStatus === 200
        ? "tags endpoint answered; generation was not attested"
        : (ollamaProbe.error ?? "offline"),
    },
  };
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (direct) {
  const report = await probeBrain();
  process.stdout.write(`${JSON.stringify(report)}\n`);
}
