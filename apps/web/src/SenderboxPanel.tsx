import { useEffect, useRef, useState, type FormEvent } from 'react';

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const DRAFTS_URL = `${API_BASE_URL}/v1/senderbox/drafts`;

type Draft = {
  draftId: string;
  recipientLabel: string;
  subject: string;
  body: string;
  digest: string;
  transport: 'LOCAL_ONLY';
  delivery: 'NOT_EXECUTED';
};

export function SenderboxPanel() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draftId, setDraftId] = useState('');
  const [recipientLabel, setRecipientLabel] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [message, setMessage] = useState('Loading local drafts…');
  const mountedRef = useRef(true);

  const loadDrafts = async () => {
    try {
      const response = await fetch(DRAFTS_URL, { headers: { accept: 'application/json' } });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error ?? `HTTP ${response.status}`);
      if (!mountedRef.current) return;
      setDrafts(Array.isArray(payload.drafts) ? payload.drafts : []);
      setMessage(`${payload.total ?? 0}/64 in-memory drafts · no transport`);
    } catch (error) {
      if (!mountedRef.current) return;
      setMessage(`Senderbox unavailable: ${String(error instanceof Error ? error.message : error)}`);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    void loadDrafts();
    return () => { mountedRef.current = false; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const response = await fetch(DRAFTS_URL, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ draftId, recipientLabel, subject, body }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error ?? 'Draft rejected');
      if (!mountedRef.current) return;
      setDraftId(''); setRecipientLabel(''); setSubject(''); setBody('');
      await loadDrafts();
      if (!mountedRef.current) return;
      setMessage(`${payload.status} · LOCAL_ONLY · NOT_EXECUTED`);
    } catch (error) {
      if (!mountedRef.current) return;
      setMessage(`Draft not stored: ${String(error instanceof Error ? error.message : error)}`);
    }
  };

  return (
    <section aria-label="Local senderbox" style={{ marginTop: '18px', padding: '18px', background: '#07121b', border: '1px solid #facc1533', borderRadius: '6px' }}>
      <div style={{ color: '#facc15', fontSize: '13px', fontWeight: 'bold' }}>LOCAL SENDERBOX · NO SEND</div>
      <p style={{ color: '#94a3b8', fontSize: '11px', lineHeight: 1.5 }}>Drafts stay in bounded memory. No mailbox, credentials, network transport, or message delivery is available.</p>
      <form onSubmit={submit} style={{ display: 'grid', gap: '8px', maxWidth: '640px' }}>
        <label>Draft ID<input required pattern="[a-z0-9][a-z0-9._-]*" maxLength={64} value={draftId} onChange={(event) => setDraftId(event.target.value)} /></label>
        <label>Recipient label<input required maxLength={120} value={recipientLabel} onChange={(event) => setRecipientLabel(event.target.value)} /></label>
        <label>Subject<input maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
        <label>Body<textarea required maxLength={20000} value={body} onChange={(event) => setBody(event.target.value)} /></label>
        <button type="submit" className="vibe-proof-toggle">Store local draft</button>
      </form>
      <div aria-live="polite" style={{ color: '#94a3b8', fontSize: '11px', marginTop: '10px' }}>{message}</div>
      <ul aria-label="Stored local drafts" style={{ color: '#cbd5e1', fontSize: '11px' }}>
        {drafts.map((draft) => <li key={draft.draftId}>{draft.draftId} · {draft.recipientLabel} · {draft.delivery} · {draft.digest.slice(0, 12)}…</li>)}
      </ul>
    </section>
  );
}
