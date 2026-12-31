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
const LazyEteHousePanel = lazy(() =>
  import('./EteHousePanel').then(({ EteHousePanel }) => ({ default: EteHousePanel }))
);
const LazyOneUIMirrorPortal = lazy(() =>
  import('./OneUIMirrorPortal').then(({ OneUIMirrorPortal }) => ({ default: OneUIMirrorPortal }))
);

type LazyHouseSurface = Exclude<HouseSurface, 'conversation'>;

const HOUSE_SURFACE_LOADING_LABELS: Record<LazyHouseSurface, string> = {
  dashboard: 'full system dashboard',
  belville: 'Project Belville Terminal',
  browser: 'Reality Browser',
  presence: 'Presence Bridge',
  ete: '💧 ∆VRØ House',
  oneui: 'One UI Mirror-Water preview',
};

export function HouseSurfaceLoading({ surface }: { surface: LazyHouseSurface }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" style={{ padding: '24px', textAlign: 'center' }}>
      Loading {HOUSE_SURFACE_LOADING_LABELS[surface]}…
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
  // The entity visibility settings page lives inside the dashboard surface, so
  // a direct #settings link opens that surface instead of the chat.
  const [dashboardOpen, setDashboardOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash === '#settings';
  });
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
  const [eteOpen, setEteOpen] = useState(false);
  const [oneUIOpen, setOneUIOpen] = useState(false);
  const [browserInitialUrl, setBrowserInitialUrl] = useState<string>(
    'http://127.0.0.1:5000/v1/continuum/audit',
  );
  const [browserInitialIntent, setBrowserInitialIntent] = useState<string>('');
  const hasNavigated = useRef(false);

  const activeSurface: HouseSurface = oneUIOpen
    ? 'oneui'
    : presenceOpen
      ? 'presence'
      : browserOpen
        ? 'browser'
        : belvilleOpen
          ? 'belville'
          : eteOpen
            ? 'ete'
            : dashboardOpen
              ? 'dashboard'
              : 'conversation';
  const previousSurface = useRef(activeSurface);
  const requestedDockSurface = useRef<HouseSurface | null>(null);

  const openSurface = (surface: HouseSurface) => {
    requestedDockSurface.current = surface === activeSurface ? null : surface;
    setDashboardOpen(surface === 'dashboard');
    setBelvilleOpen(surface === 'belville');
    setBrowserOpen(surface === 'browser');
    setPresenceOpen(surface === 'presence');
    setEteOpen(surface === 'ete');
    setOneUIOpen(surface === 'oneui');
  };

  useEffect(() => {
    const priorSurface = previousSurface.current;
    previousSurface.current = activeSurface;
    const dockTarget = requestedDockSurface.current;
    requestedDockSurface.current = null;
    if (!hasNavigated.current) {
      hasNavigated.current = true;
      return;
    }

    if (dockTarget && dockTarget !== 'presence' && dockTarget !== 'browser') {
      const frame = window.requestAnimationFrame(() => {
        document.getElementById(`house-face-${dockTarget}`)?.focus();
      });
      return () => window.cancelAnimationFrame(frame);
    }

    if (
      priorSurface === 'presence' ||
      priorSurface === 'browser' ||
      activeSurface === 'presence' ||
      activeSurface === 'browser'
    ) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(dashboardOpen ? 'experience-mode-dashboard' : 'experience-mode-vibe')
        ?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeSurface, dashboardOpen]);

  return (
    <div className="house-app">
      <HouseSurfaceDock active={activeSurface} onChange={openSurface} />
      <div
        className="house-app-surface"
        hidden={
          dashboardOpen || belvilleOpen || browserOpen || presenceOpen || eteOpen || oneUIOpen
        }
        aria-hidden={
          dashboardOpen || belvilleOpen || browserOpen || presenceOpen || eteOpen || oneUIOpen
        }
      >
        <VibeOS
          active={
            !dashboardOpen &&
            !belvilleOpen &&
            !browserOpen &&
            !presenceOpen &&
            !eteOpen &&
            !oneUIOpen
          }
          onOpenDashboard={() => setDashboardOpen(true)}
          onOpenBelville={() => setBelvilleOpen(true)}
          onOpenBrowser={(initialUrl, initialIntent) => {
            if (initialUrl) setBrowserInitialUrl(initialUrl);
            if (initialIntent !== undefined) setBrowserInitialIntent(initialIntent);
            setBrowserOpen(true);
          }}
          onOpenPresence={() => setPresenceOpen(true)}
        />
      </div>
      {dashboardOpen && !belvilleOpen && !browserOpen && !presenceOpen && !oneUIOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<HouseSurfaceLoading surface="dashboard" />}>
            <LazyLegacyDashboard onClose={() => setDashboardOpen(false)} />
          </Suspense>
        </div>
      )}
      {belvilleOpen && !browserOpen && !presenceOpen && !oneUIOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<HouseSurfaceLoading surface="belville" />}>
            <LazyProjectBelvilleTerminal onExit={() => setBelvilleOpen(false)} />
          </Suspense>
        </div>
      )}
      {browserOpen && !presenceOpen && !oneUIOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<HouseSurfaceLoading surface="browser" />}>
            <LazyRealityBrowserModal
              initialUrl={browserInitialUrl}
              initialIntent={browserInitialIntent}
              onClose={() => setBrowserOpen(false)}
            />
          </Suspense>
        </div>
      )}
      {presenceOpen && !oneUIOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<HouseSurfaceLoading surface="presence" />}>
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
      {eteOpen && !oneUIOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<HouseSurfaceLoading surface="ete" />}>
            <LazyEteHousePanel onClose={() => setEteOpen(false)} />
          </Suspense>
        </div>
      )}
      {oneUIOpen && (
        <div className="house-app-surface">
          <Suspense fallback={<HouseSurfaceLoading surface="oneui" />}>
            <LazyOneUIMirrorPortal />
          </Suspense>
        </div>
      )}
    </div>
  );
}

export default App;
