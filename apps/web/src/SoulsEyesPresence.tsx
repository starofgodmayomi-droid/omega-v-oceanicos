import { useEffect, useState } from 'react';
import { theme } from './oceanicosTheme';

// Same browser-facing default as App: /api is proxied to the API by Vite.
const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

/**
 * `/?presence=1` — ∆+V+R+Ø HOUSE stillness surface.
 *
 * A breathing timer and the live spine status. It observes the spine and
 * waits; it does not command, execute, or claim anything beyond what the
 * health response said.
 */
export function SoulsEyesPresence() {
  const [seconds, setSeconds] = useState(0);
  const [spine, setSpine] = useState<'CHECKING' | 'ONLINE' | 'UNKNOWN'>('CHECKING');

  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const body = await response.json();
        if (!cancelled) setSpine(response.ok && body?.status === 'ok' ? 'ONLINE' : 'UNKNOWN');
      } catch {
        if (!cancelled) setSpine('UNKNOWN');
      }
    };
    check();
    const poll = window.setInterval(check, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, []);

  return (
    <main
      aria-label="Soul's Eyes presence"
      style={{
        minHeight: '100vh',
        background: theme.bgGradient,
        color: theme.text,
        fontFamily: theme.fontSans,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        padding: '24px',
        textAlign: 'center',
      }}
    >
      <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.28em', color: theme.accent }}>
        ∆ + V + R + Ø · SOUL'S EYES
      </p>
      <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 600 }}>Ọríṣẹ́ Tó</h1>
      <p style={{ margin: 0, color: theme.textMuted, fontSize: '13px' }}>Stillness · {seconds}s</p>
      <p style={{ margin: 0, color: theme.textMuted, fontSize: '13px' }}>Spine · {spine}</p>
      <p style={{ margin: 0, color: theme.textDim, fontSize: '11px', maxWidth: '320px' }}>
        Reality remains the final authority. Attest, don't assert.
      </p>
    </main>
  );
}

export default SoulsEyesPresence;
