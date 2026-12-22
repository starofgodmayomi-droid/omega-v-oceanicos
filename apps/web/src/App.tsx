import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { VibeOS } from './VibeOS';
import { HouseSurfaceDock, type HouseSurface } from './HouseSurfaceDock';

const LazyLegacyDashboard = lazy(() =>
  import('./LegacyDashboard').then(({ LegacyDashboard }) => ({ default: LegacyDashboard }))
);
const LazyProjectBelvilleTerminal = lazy(() =>
  import('./components/ProjectBelvilleTerminal').then(({ ProjectBelvilleTerminal }) => ({
    default: ProjectBelvilleTerminal,
  }))
);
const LazyRealityBrowserModal = lazy(() =>
  import('./components/RealityBrowserModal').then(({ RealityBrowserModal }) => ({
    default: RealityBrowserModal,
  }))
);
const LazyPresenceBridgeModal = lazy(() =>
  import('./components/PresenceBridgeModal').then(({ PresenceBridgeModal }) => ({
    default: PresenceBridgeModal,
  }))
);

function DashboardLoading() {
  return (
    <div role="status" aria-live="polite" style={{ padding: '24px', textAlign: 'center' }}>
      Loading full system dashboard…
    </div>
  );
}

/*
 * Two levels, one door each.
 *
 * The main view is the Vibe OS chat. The full instrument panel is mounted only
 * when asked for. The chat stays mounted but hidden while the dashboard is open
 * so a user's draft and conversation survive the view switch; its health probe
 * is paused in that state.
 */
export function App() {
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [belvilleOpen, setBelvilleOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('terminal') === 'belville';
  });
  const [browserOpen, setBrowserOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('browser') === '1';
  });
  const [presenceOpen, setPresenceOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('presence') === '1';
  });
  const [browserInitialUrl, setBrowserInitialUrl] = useState<string>(
    'http://127.0.0.1:5000/v1/continuum/audit',
  );
  const [browserInitialIntent, setBrowserInitialIntent] = useState<string>('');
  const hasNavigated = useRef(false);

  const activeSurface: HouseSurface = presenceOpen
    ? 'presence'
    : browserOpen
      ? 'browser'
      : belvilleOpen
        ? 'belville'
        : dashboardOpen
          ? 'dashboard'
          : 'conversation';
  const previousSurface = useRef(activeSurface);
  const requestedSurface = useRef<HouseSurface | null>(null);

  const openSurface = (surface: HouseSurface) => {
    requestedSurface.current = surface === activeSurface ? null : surface;
    setDashboardOpen(surface === 'dashboard');
    setBelvilleOpen(surface === 'belville');
    setBrowserOpen(surface === 'browser');
    setPresenceOpen(surface === 'presence');
  };

  useEffect(() => {
    const priorSurface = previousSurface.current;
    previousSurface.current = activeSurface;
    const requested = requestedSurface.current;
    requestedSurface.current = null;
    if (!hasNavigated.current) {
      hasNavigated.current = true;
      return;
    }
    if (
      priorSurface === 'presence' ||
      priorSurface === 'browser' ||
      activeSurface === 'presence' ||
      activeSurface === 'browser'
    ) {
      if (
        (priorSurface === 'presence' || priorSurface === 'browser') &&
        activeSurface !== 'presence' &&
        activeSurface !== 'browser' &&
        requested === activeSurface
      ) {
        const frame = window.requestAnimationFrame(() => {
          document.getElementById(`house-face-${activeSurface}`)?.focus();
        });
        return () => window.cancelAnimationFrame(frame);
      }
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`house-face-${activeSurface}`)?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeSurface]);

  return (
    <div className="house-app">
      <HouseSurfaceDock active={activeSurface} onChange={openSurface} />
      <div
        className="house-app-surface"
        hidden={dashboardOpen || belvilleOpen || browserOpen || presenceOpen}
        aria-hidden={dashboardOpen || belvilleOpen || browserOpen || presenceOpen}
      >
        <VibeOS
          active={!dashboardOpen && !belvilleOpen && !browserOpen && !presenceOpen}
          onOpenBelville={() => setBelvilleOpen(true)}
          onOpenBrowser={(initialUrl, initialIntent) => {
            if (initialUrl) setBrowserInitialUrl(initialUrl);
            if (initialIntent !== undefined) setBrowserInitialIntent(initialIntent);
            setBrowserOpen(true);
          }}
          onOpenPresence={() => setPresenceOpen(true)}
        />
      </div>
      {dashboardOpen && !belvilleOpen && !browserOpen && !presenceOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<DashboardLoading />}>
            <LazyLegacyDashboard />
          </Suspense>
        </div>
      )}
      {belvilleOpen && !browserOpen && !presenceOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<DashboardLoading />}>
            <LazyProjectBelvilleTerminal onExit={() => setBelvilleOpen(false)} />
          </Suspense>
        </div>
      )}
      {browserOpen && !presenceOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<DashboardLoading />}>
            <LazyRealityBrowserModal
              initialUrl={browserInitialUrl}
              initialIntent={browserInitialIntent}
              onClose={() => setBrowserOpen(false)}
            />
          </Suspense>
        </div>
      )}
      {presenceOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<DashboardLoading />}>
            <LazyPresenceBridgeModal
              onClose={() => setPresenceOpen(false)}
              onOpenBrowser={(initialUrl, initialIntent) => {
                if (initialUrl) setBrowserInitialUrl(initialUrl);
                if (initialIntent !== undefined) setBrowserInitialIntent(initialIntent);
                setPresenceOpen(false);
                setBrowserOpen(true);
              }}
              onOpenStudio={() => {
                setPresenceOpen(false);
                window.dispatchEvent(new CustomEvent('omega:open-studio'));
              }}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}

export default App;
