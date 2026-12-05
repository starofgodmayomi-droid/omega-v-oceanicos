import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { VibeOS } from './VibeOS';

const LazyLegacyDashboard = lazy(() =>
  import('./LegacyDashboard').then(({ LegacyDashboard }) => ({ default: LegacyDashboard }))
);
const LazyProjectBelvilleTerminal = lazy(() =>
  import('./components/ProjectBelvilleTerminal').then(({ ProjectBelvilleTerminal }) => ({
    default: ProjectBelvilleTerminal,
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
  const hasNavigated = useRef(false);

  useEffect(() => {
    if (!hasNavigated.current) {
      hasNavigated.current = true;
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(dashboardOpen ? 'experience-mode-dashboard' : 'experience-mode-vibe')
        ?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [dashboardOpen]);

  return (
    <>
      <div hidden={dashboardOpen || belvilleOpen} aria-hidden={dashboardOpen || belvilleOpen}>
        <VibeOS
          active={!dashboardOpen && !belvilleOpen}
          onOpenDashboard={() => setDashboardOpen(true)}
          onOpenBelville={() => setBelvilleOpen(true)}
        />
      </div>
      {dashboardOpen && !belvilleOpen && (
        <Suspense fallback={<DashboardLoading />}>
          <LazyLegacyDashboard onClose={() => setDashboardOpen(false)} />
        </Suspense>
      )}
      {belvilleOpen && (
        <Suspense fallback={<DashboardLoading />}>
          <LazyProjectBelvilleTerminal onExit={() => setBelvilleOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

export default App;
