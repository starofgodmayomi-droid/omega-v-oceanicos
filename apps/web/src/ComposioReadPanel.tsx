import { useMemo, useState } from 'react';
import {
  COMPOSIO_READ_TOOLS,
  requestComposioRead,
  type ComposioReadView,
  type ComposioStatus,
} from './composio-read';
import './ComposioReadPanel.css';

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

const IDLE: ComposioReadView = {
  phase: 'idle',
  status: null,
  detail: 'No read has been requested. The gateway stays closed until you ask for one allowlisted source.',
  toolSlug: null,
  toolkit: null,
  evidenceHash: null,
  journal: null,
  resultText: null,
  limitation:
    'Read-only. Credentials never enter the browser. UNKNOWN is not upgraded to VERIFIED.',
};

function statusClass(status: ComposioStatus | null): string {
  return status ? `composio-status composio-status--${status.toLowerCase().replace('_', '-')}` : 'composio-status';
}

export function ComposioReadPanel() {
  const [slug, setSlug] = useState(COMPOSIO_READ_TOOLS[0].slug);
  const [values, setValues] = useState<Record<string, string>>({ owner: 'starofgodmayomi-droid', repo: 'omega-v-oceanicos' });
  const [view, setView] = useState<ComposioReadView>(IDLE);
  const [busy, setBusy] = useState(false);
  const tool = useMemo(() => COMPOSIO_READ_TOOLS.find((item) => item.slug === slug) ?? COMPOSIO_READ_TOOLS[0], [slug]);

  const read = async () => {
    if (busy) return;
    setBusy(true);
    setView({ ...IDLE, phase: 'loading', detail: 'Asking the OceanicOS proxy for one allowlisted read…' });
    const next = await requestComposioRead(API_BASE_URL, tool.slug, values);
    setView(next);
    setBusy(false);
  };

  return (
    <section className="composio-read" aria-label="Composio read-only source inspection">
      <header className="composio-read-head">
        <div>
          <p className="composio-kicker">Source inspection · read only</p>
          <h2>GitHub and Notion, through the server gateway</h2>
        </div>
        <p className="composio-limit">{view.limitation}</p>
      </header>

      <div className="composio-form">
        <label>
          Allowlisted read
          <select
            aria-label="Allowlisted read"
            value={tool.slug}
            onChange={(event) => setSlug(event.target.value)}
            disabled={busy}
          >
            {COMPOSIO_READ_TOOLS.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {tool.fields.map((field) => (
          <label key={field}>
            {field}
            <input
              aria-label={field}
              value={values[field] ?? ''}
              maxLength={512}
              disabled={busy}
              onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))}
            />
          </label>
        ))}
        <button type="button" onClick={() => void read()} disabled={busy}>
          {busy ? 'Reading…' : 'Read source'}
        </button>
      </div>

      <div className="composio-result" role="status" aria-live="polite">
        <div className="composio-result-row">
          <span className="composio-phase">{view.phase === 'idle' ? 'empty' : view.phase}</span>
          {view.status && <strong className={statusClass(view.status)}>{view.status}</strong>}
        </div>
        <p>{view.detail}</p>
        {view.evidenceHash && (
          <p className="composio-meta">
            evidence <code>{view.evidenceHash}</code>
          </p>
        )}
        {view.journal && (
          <p className="composio-meta">
            journal sequence {view.journal.sequence ?? '—'}
            {view.journal.hash ? ` · ${view.journal.hash.slice(0, 12)}` : ''}
            {view.journal.limitation ? ` · ${view.journal.limitation}` : ''}
          </p>
        )}
        {view.resultText && <pre>{view.resultText}</pre>}
      </div>
    </section>
  );
}
