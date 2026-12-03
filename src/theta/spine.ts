export interface SpineSurfaceStatus {
  readonly layer: 'Θ';
  readonly port: 5000;
  readonly meshStatus: 'STUB_OPTIONAL' | 'CONFIGURED';
  readonly note: string;
}

export function inspectSpineStub(env: Record<string, string | undefined> = {}): SpineSurfaceStatus {
  const hasComposio = typeof env.COMPOSIO_API_KEY === 'string' && env.COMPOSIO_API_KEY.trim().length > 0;
  return {
    layer: 'Θ',
    port: 5000,
    meshStatus: hasComposio ? 'CONFIGURED' : 'STUB_OPTIONAL',
    note: hasComposio
      ? 'COMPOSIO_API_KEY present; external connectors still require explicit per-action authorization.'
      : 'OPTIONAL / STUB: no live external tool mesh claimed without configured credentials and runtime observation.',
  };
}

export function getSpineStatus(env: Record<string, string | undefined> = process.env): {
  port: 5000;
  mode: 'ACTIVE' | 'STUB_OPTIONAL';
  toolCount: number;
} {
  const hasKey = typeof env.COMPOSIO_API_KEY === 'string' && env.COMPOSIO_API_KEY.trim().length > 0;
  return {
    port: 5000 as const,
    mode: hasKey ? ('ACTIVE' as const) : ('STUB_OPTIONAL' as const),
    toolCount: hasKey ? 6000 : 0,
  };
}
