/**
 * Browser-safe KAI hash — mirrors computeKaiHash in packages/types/src/oceanic-os.ts
 * (canonical JSON + SHA-256). Lets the console attach the expected digest to a
 * DeltaEnvelope before POSTing it to /v1/oceanicos/delta; the server recomputes
 * and compares it, so this hash is a claim, never proof.
 */
const canonical = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
};

export async function computeKaiHash(envelope: Record<string, unknown>): Promise<string> {
  const { kaiHash: _ignored, ...content } = envelope;
  const bytes = new TextEncoder().encode(canonical(content));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
