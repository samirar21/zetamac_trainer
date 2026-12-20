import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { PlayPage } from './pages/PlayPage';
import { hrefOf, navigate, useRoute, type Route } from './router';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { SyncBadge } from './components/SyncBadge';
import { requestSync } from '../sync/scheduler';
import { applyUpdate, onUpdateAvailable, updateAvailable } from '../pwa';

// Heavy pages are split out so the play screen loads (and runs) with the smallest possible bundle.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const DataPage = lazy(() => import('./pages/DataPage'));

export function App() {
  const route = useRoute();
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [running, setRunning] = useState(false);
  const [hasUpdate, setHasUpdate] = useState(updateAvailable);
  useEffect(() => onUpdateAvailable(() => setHasUpdate(true)), []);
  // Apply a new version automatically when it can't disturb anything: right after load (before a run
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

  const onRunSaved = useCallback(() => requestSync('run'), []);

  return (
    <div className={`app ${running ? 'running' : ''} route-${route}`}>
      {!running && (
        <nav className="nav">
          <a className="brand" href="/" onClick={link('play')}>
            zetamac<span>trainer</span>
          </a>
          <NavLink r="play" cur={route}>Play</NavLink>
          <NavLink r="dashboard" cur={route}>Dashboard</NavLink>
          <NavLink r="data" cur={route}>Data &amp; sync</NavLink>
          {hasUpdate && (
            <button className="link small" onClick={applyUpdate} title="A new version is ready">
              update ↻
            </button>
          )}
          <SyncBadge />
        </nav>
      )}
      <main className="main">
        {route === 'play' && <PlayPage prefs={prefs} setPrefs={setPrefs} onRunningChange={setRunning} onRunSaved={onRunSaved} />}
        <Suspense fallback={<div className="muted pad">Loading…</div>}>
          {route === 'dashboard' && <DashboardPage />}
          {route === 'data' && <DataPage />}
        </Suspense>
      </main>
    </div>
  );
}

function link(r: Route) {
  return (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(r);
  };
}

function NavLink({ r, cur, children }: { r: Route; cur: Route; children: React.ReactNode }) {
  return (
    <a href={hrefOf(r)} onClick={link(r)} className={`navlink ${r === cur ? 'active' : ''}`} aria-current={r === cur ? 'page' : undefined}>
      {children}
    </a>
  );
}
