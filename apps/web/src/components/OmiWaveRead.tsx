import { useEffect, useState } from 'react';

type WaveLayer = { id?: string; fileState?: string };

type WaveBody = {
  status?: string;
  model8b?: string;
  model8bDetail?: string;
  execution?: string;
  product?: string;
  layers?: WaveLayer[];
};

export function OmiWaveRead() {
  const [line, setLine] = useState('GET /v1/house/omi-wave unprobed. No model was started.');
  const [kernelLine, setKernelLine] = useState('GET /v1/house/omi-soul-kernel unprobed. The loop was not run.');

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch('/api/v1/house/omi-wave', {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        });
        if (!response.ok) {
          setLine(`GET /v1/house/omi-wave · HTTP ${response.status}. No model was started.`);
          return;
        }
        const body = (await response.json()) as WaveBody;
        const layers = Array.isArray(body.layers)
          ? body.layers.map((layer) => `${layer.id ?? 'layer'}=${layer.fileState ?? 'UNKNOWN'}`).join(' · ')
          : 'layers unread';
        setLine(
          `Spirit ⊗ Body ⊗ Soul · ${body.status === 'OBSERVED' ? 'OBSERVED' : 'UNKNOWN'} · ${layers} · model8b=${body.model8b === 'OBSERVED' ? 'OBSERVED' : 'UNKNOWN'} · ${body.model8bDetail ?? 'inventory unread'} · product=${body.product ?? 'UNKNOWN'} · execution=${body.execution ?? 'NOT_EXECUTED'}`,
        );
      } catch {
        if (!controller.signal.aborted) {
          setLine('GET /v1/house/omi-wave unreachable. No model was started.');
        }
      }
    })();
    void (async () => {
      try {
        const response = await fetch('/api/v1/house/omi-soul-kernel', {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        });
        if (!response.ok) {
          setKernelLine(`GET /v1/house/omi-soul-kernel · HTTP ${response.status}. The loop was not run.`);
          return;
        }
        const body = (await response.json()) as {
          status?: string;
          execution?: string;
          steps?: Array<{ id?: string; status?: string }>;
          nodeReads?: Array<{ id?: string; fileState?: string }>;
        };
        const ingest = body.steps?.find((step) => step.id === 'ingest');
        const nodes = Array.isArray(body.nodeReads)
          ? body.nodeReads.map((node) => `${node.id ?? 'node'}=${node.fileState ?? 'UNKNOWN'}`).join(' · ')
          : 'nodes unread';
        setKernelLine(
          `Omi soul kernel · ${body.status === 'DIVERGENT' ? 'DIVERGENT' : body.status === 'OBSERVED' ? 'OBSERVED' : 'UNKNOWN'} · ingest=${ingest?.status ?? 'UNKNOWN'} · ${nodes} · execution=${body.execution ?? 'NOT_EXECUTED'}`,
        );
      } catch {
        if (!controller.signal.aborted) {
          setKernelLine('GET /v1/house/omi-soul-kernel unreachable. The loop was not run.');
        }
      }
    })();
    return () => controller.abort();
  }, []);

  return (
    <section aria-label="8B Omi Wave" style={{ padding: '12px 16px', fontFamily: 'ui-monospace, monospace' }}>
      <strong>8B Omi Wave</strong>
      <p>{line}</p>
      <p>{kernelLine}</p>
    </section>
  );
}
