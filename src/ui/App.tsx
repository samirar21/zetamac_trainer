import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { PlayPage } from './pages/PlayPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { useRoute, type Route } from './router';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { AccountLink } from './components/AccountLink';
import { RouteLink } from './components/RouteLink';
import { FailureBoundary } from './components/Failure';
import { requestSync } from '../sync/scheduler';
import { applyUpdate, onUpdateAvailable, updateAvailable } from '../pwa';

// Heavy pages are split out so the play screen loads (and runs) with the smallest possible bundle.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const DataPage = lazy(() => import('./pages/DataPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));

export function App() {
  const route = useRoute();
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [running, setRunning] = useState(false);
  const [hasUpdate, setHasUpdate] = useState(updateAvailable);
  useEffect(() => onUpdateAvailable(() => setHasUpdate(true)), []);
  // Apply a new version automatically when it can’t disturb anything: right after load (before a run
  // could have started) or on the dashboard/data pages. Never during a run or on a fresh end screen.
  useEffect(() => {
    if (hasUpdate && !running && (performance.now() < 10_000 || route !== 'play')) applyUpdate();
  }, [hasUpdate, running, route]);
  const setPrefs = useCallback((p: Prefs) => {
    setPrefsState(p);
    savePrefs(p);
  }, []);

  // Background sync on load; never during a run.
  useEffect(() => {
    requestSync('load');
  }, []);

  // Warm the Progress and Data chunks once the browser is idle, so they open instantly. Skipped mid-run.
  useEffect(() => {
    const warm = () => {
      if (document.documentElement.classList.contains('is-playing')) return;
      void import('./pages/DashboardPage');
      void import('./pages/DataPage');
    };
    const hasIdle = 'requestIdleCallback' in window;
    const id = hasIdle ? window.requestIdleCallback(warm, { timeout: 3000 }) : window.setTimeout(warm, 1500);
    return () => (hasIdle ? window.cancelIdleCallback(id) : window.clearTimeout(id));
  }, []);

  const onRunSaved = useCallback(() => {
    localStorage.setItem('zt.returning', '1');
    requestSync('run');
  }, []);

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  // The wordmark and Play link also leave a result: remount the game on its first screen.
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    const on = () => setVisit((v) => v + 1);
    window.addEventListener('zt:ready', on);
    return () => window.removeEventListener('zt:ready', on);
  }, []);

  return (
    <div className="app">
      {!running && (
        <>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <nav className="nav" aria-label="Main">
            <RouteLink to="play" className="wordmark">
              <span translate="no">
                Zetamac<span className="wordmark-end"> trainer</span>
              </span>
            </RouteLink>
            {hasUpdate && (
              <button className="link" onClick={applyUpdate}>
                Update app
              </button>
            )}
            <NavLink r="play" cur={route}>Play</NavLink>
            <NavLink r="dashboard" cur={route}>Progress</NavLink>
            <NavLink r="data" cur={route}>Data</NavLink>
            <AccountLink />
          </nav>
        </>
      )}
      <main className="main" id="main" tabIndex={-1}>
        <FailureBoundary key={route}>
          {route === 'play' && <PlayPage key={visit} prefs={prefs} setPrefs={setPrefs} onRunningChange={setRunning} onRunSaved={onRunSaved} />}
          {route === 'missing' && <NotFoundPage />}
          <Suspense fallback={<p className="page quiet">Loading…</p>}>
            {route === 'dashboard' && <DashboardPage />}
            {route === 'data' && <DataPage />}
            {(route === 'privacy' || route === 'terms') && <LegalPage doc={route} />}
          </Suspense>
        </FailureBoundary>
      </main>
      {!running && (
        <footer className="foot">
          <RouteLink to="privacy">Privacy</RouteLink>
          <RouteLink to="terms">Terms</RouteLink>
        </footer>
      )}
    </div>
  );
}

const TITLES: Record<Route, string> = {
  play: 'Zetamac trainer: timed arithmetic practice',
  dashboard: 'Progress | Zetamac trainer',
  data: 'Data | Zetamac trainer',
  privacy: 'Privacy | Zetamac trainer',
  terms: 'Terms | Zetamac trainer',
  missing: 'Page not found | Zetamac trainer',
};

function NavLink({ r, cur, children }: { r: Route; cur: Route; children: string }) {
  return (
    <RouteLink to={r} current={r === cur}>
      {children}
    </RouteLink>
  );
}
