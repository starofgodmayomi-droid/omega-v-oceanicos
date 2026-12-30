export interface BrainEndpointStub {
  readonly layer: 'Ψ';
  readonly primaryPythonCompanion: 'http://127.0.0.1:8088';
  readonly secondaryOllama: 'http://127.0.0.1:11434';
  readonly liveStatus: 'UNVERIFIED_OPTIONAL';
}

export const BRAIN_ENDPOINT_STUB: BrainEndpointStub = {
  layer: 'Ψ',
  primaryPythonCompanion: 'http://127.0.0.1:8088',
  secondaryOllama: 'http://127.0.0.1:11434',
  liveStatus: 'UNVERIFIED_OPTIONAL',
};

export async function checkBrainWitness(): Promise<
  | { endpoint: 'http://127.0.0.1:8088/tensor/4'; status: 'VERIFIED_PRIMARY' }
  | { endpoint: 'http://127.0.0.1:11434'; fallback: 'NUMPY_DETERMINISTIC'; status: 'DEGRADED_SECONDARY' }
> {
  try {
    const res = await fetch('http://127.0.0.1:8088/tensor/4', { signal: AbortSignal.timeout(1500) });
    if (res.ok) {
      return { endpoint: 'http://127.0.0.1:8088/tensor/4', status: 'VERIFIED_PRIMARY' as const };
    }
  } catch {
    // Fail closed to local degraded deterministic fallback when :8088 companion is offline.
  }
  return {
    endpoint: 'http://127.0.0.1:11434',
    fallback: 'NUMPY_DETERMINISTIC',
    status: 'DEGRADED_SECONDARY' as const,
  };
}
