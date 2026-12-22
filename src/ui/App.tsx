import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PlayPage } from './pages/PlayPage';
import { hrefOf, navigate, useRoute, type Route } from './router';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { AccountLink } from './components/AccountLink';
import { RouteLink } from './components/RouteLink';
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
      if (document.querySelector('.game')) return;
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

  // Active-page indicator: one bar that slides to the current link (transform only).
  const links = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ x: number; w: number; ready: boolean } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = links.current?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!el) return setInd(null); // Privacy and Terms aren't in the nav
      const cs = getComputedStyle(el);
      const pl = parseFloat(cs.paddingLeft);
      const w = el.clientWidth - pl - parseFloat(cs.paddingRight);
      setInd((p) => ({ x: el.offsetLeft + pl, w, ready: p !== null }));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [route, running]);

  return (
    <div className={`app ${running ? 'running' : ''} route-${route}`}>
      {!running && (
        <a className="skip" href="#main">
          Skip to content
        </a>
      )}
      {!running && (
        <nav className="nav" aria-label="Main">
          <a className="wordmark" href="/" onClick={link('play')} aria-label="Zetamac trainer, play" translate="no">
            <b>zetamac</b>
            <span> trainer</span>
          </a>
          <div className="nav-links" ref={links}>
            <NavLink r="play" cur={route}>Play</NavLink>
            <NavLink r="dashboard" cur={route}>Progress</NavLink>
            <NavLink r="data" cur={route}>Data</NavLink>
            {ind && <span className={`nav-ind ${ind.ready ? 'is-ready' : ''}`} style={{ transform: `translateX(${ind.x}px) scaleX(${ind.w / 100})` }} aria-hidden="true" />}
          </div>
          <div className="nav-end">
            {hasUpdate && (
              <button className="nav-update" onClick={applyUpdate} title="A new version is ready">
                Update
              </button>
            )}
            <AccountLink />
          </div>
        </nav>
      )}
      <main className="main" id="main" tabIndex={-1}>
        {route === 'play' && <PlayPage prefs={prefs} setPrefs={setPrefs} onRunningChange={setRunning} onRunSaved={onRunSaved} />}
        <Suspense fallback={null}>
          {route === 'dashboard' && <DashboardPage />}
          {route === 'data' && <DataPage />}
          {(route === 'privacy' || route === 'terms') && <LegalPage key={route} doc={route} />}
        </Suspense>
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
  play: 'Zetamac trainer: arithmetic sprints with analytics',
  dashboard: 'Progress – Zetamac trainer',
  data: 'Data – Zetamac trainer',
  privacy: 'Privacy – Zetamac trainer',
  terms: 'Terms – Zetamac trainer',
};

function link(r: Route) {
  return (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(r);
  };
}

function NavLink({ r, cur, children }: { r: Route; cur: Route; children: React.ReactNode }) {
  return (
    <a href={hrefOf(r)} onClick={link(r)} className="navlink" aria-current={r === cur ? 'page' : undefined}>
      {children}
    </a>
  );
}
