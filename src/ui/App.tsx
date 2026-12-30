import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { PlayPage } from './pages/PlayPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PAGES, hrefOf, navigate, preload, useRoute, type Route } from './router';
import { Button } from './kit/Button';
import { Tabs } from './kit/Tabs';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { AccountLink } from './components/AccountLink';
import { RouteLink } from './components/RouteLink';
import { DataShell, LeaderboardShell, ProgressShell } from './components/PageShell';
import { FailureBoundary } from './components/Failure';
import { requestSync } from '../sync/scheduler';
import { applyUpdate, onUpdateAvailable, pageChanged, updateAvailable } from '../updates';

// Heavy pages are split out so the play screen loads (and runs) with the smallest possible bundle.
const DashboardPage = lazy(PAGES.dashboard);
const LeaderboardPage = lazy(PAGES.leaderboard);
const DataPage = lazy(PAGES.data);
const LegalPage = lazy(PAGES.legal);

const NAV = (['play', 'dashboard', 'leaderboard', 'data'] as const).map((id) => ({ id, label: { play: 'Play', dashboard: 'Progress', leaderboard: 'Leaderboard', data: 'Data' }[id], href: hrefOf(id) }));

export function App() {
  const route = useRoute();
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [running, setRunning] = useState(false);
  const [hasUpdate, setHasUpdate] = useState(updateAvailable);
  useEffect(() => onUpdateAvailable(() => setHasUpdate(true)), []);
  // Runs after the new page's own effects, so a round it starts at once already holds the reload back.
  useEffect(() => pageChanged(), [route]);
  const setPrefs = useCallback((p: Prefs) => {
    setPrefsState(p);
    savePrefs(p);
  }, []);

  // A link to a section (/#how): the browser looked for it before the page was drawn, so go there now. Once per
  // load only; the address keeps its hash, and coming back from a round must not jump.
  useEffect(() => {
    const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (!el) return;
    el.scrollIntoView();
    el.focus({ preventScroll: true });
  }, []);

  // Background sync on load; never during a run.
  useEffect(() => {
    requestSync('load');
  }, []);

  // Warm the other pages’ chunks once the browser is idle, so they open instantly. Skipped mid-run.
  useEffect(() => {
    const warm = () => {
      if (document.documentElement.classList.contains('is-playing')) return;
      preload('dashboard');
      preload('leaderboard');
      preload('data');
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
          <header className="nav">
            <RouteLink to="play" className="wordmark">
              <span translate="no">
                <b>twelve</b>tens
              </span>
            </RouteLink>
            {hasUpdate && (
              <Button size="row" onClick={applyUpdate}>
                Update app
              </Button>
            )}
            <Tabs kind="nav" label="Pages" items={NAV} value={NAV.some((n) => n.id === route) ? (route as (typeof NAV)[number]['id']) : null} onSelect={navigate} onIntent={preload} />
            <AccountLink />
          </header>
        </>
      )}
      <main className="main" id="main" tabIndex={-1}>
        <FailureBoundary key={route}>
          {route === 'play' && <PlayPage key={visit} prefs={prefs} setPrefs={setPrefs} onRunningChange={setRunning} onRunSaved={onRunSaved} />}
          {route === 'missing' && <NotFoundPage />}
          <Suspense fallback={route === 'dashboard' ? <ProgressShell /> : route === 'leaderboard' ? <LeaderboardShell /> : route === 'data' ? <DataShell /> : <div className="page" aria-busy="true" />}>
            {route === 'dashboard' && <DashboardPage />}
            {route === 'leaderboard' && <LeaderboardPage />}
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
  play: 'twelvetens: timed arithmetic practice',
  dashboard: 'Progress | twelvetens',
  leaderboard: 'Leaderboard | twelvetens',
  data: 'Data | twelvetens',
  privacy: 'Privacy | twelvetens',
  terms: 'Terms | twelvetens',
  missing: 'Page not found | twelvetens',
};
