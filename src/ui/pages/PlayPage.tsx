import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { CLASSIC_SETTINGS, cloneSettings, sanitizeSettings, settingsProblems } from '../../core/settings';
import { generateProblem } from '../../core/generator';
import { defaultRng } from '../../core/rng';
import type { GameSettings } from '../../core/types';
import type { FocusSpec } from '../../drill/focus';
import { saveCarryOver } from '../../drill/reviewStore';
import { getSyncStatus } from '../../sync/scheduler';
import { GameScreen, type RunConfig, type RunResult } from '../components/GameScreen';
import { EndScreen } from '../components/EndScreen';
import { Ready, type Tab } from '../components/Ready';
import { HomeBelow } from '../components/HomeBelow';
import { makeLaunch, type DrillLaunch } from '../components/DrillSetup';
import { resolveDevice, type Prefs } from '../prefs';
import { bestOf, loadStanding, type Standing } from '../standing';
import { openPhoneKeyboard } from '../keyboard';
import { shapeOfSettings } from '../shape';
import { takeIntent } from '../intent';
import { readParam, writeParam } from '../urlState';
import { keepPage, useKeepPage } from '../../updates';

type Phase = { kind: 'ready' } | { kind: 'run'; key: number } | { kind: 'end'; result: RunResult; aborted: boolean };
type Make = () => Promise<RunConfig> | RunConfig;

/** Length of a drill started from one result or one times-table cell. */
const SHORT_DRILL_SEC = 60;

export function classicConfig(): RunConfig {
  const settings = cloneSettings(CLASSIC_SETTINGS);
  return { mode: 'classic', settings, source: { next: () => generateProblem(settings, defaultRng) } };
}

export function customConfig(s: GameSettings): RunConfig {
  const settings = sanitizeSettings(s);
  return { mode: 'custom', settings, source: { next: () => generateProblem(settings, defaultRng) }, label: 'custom', shape: shapeOfSettings(settings) };
}

interface Props {
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  onRunningChange: (running: boolean) => void;
  onRunSaved: () => void;
}

export function PlayPage({ prefs, setPrefs, onRunningChange, onRunSaved }: Props) {
  const [tab, setTab] = useState<Tab>(() => {
    const m = readParam('mode');
    return m === 'custom' || m === 'drill' || m === 'focus' ? m : 'classic';
  });
  useEffect(() => writeParam('mode', tab, 'classic'), [tab]);
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  const [config, setConfig] = useState<RunConfig | null>(null);
  /** Rebuilds the round (fresh problem source) for a restart. */
  const [again, setAgain] = useState<{ make: Make; launch: DrillLaunch | null } | null>(null);
  // Re-resolved on every phase change, so a remembered keyboard applies from the next round (never mid-round).
  const device = useMemo(() => resolveDevice(prefs.device), [prefs.device, phase]);
  const running = phase.kind === 'run';
  // What an update must not take away: a round, a result, and choices that aren't stored (Focus, an unfinished Custom field).
  const unsaved = tab === 'focus' || (tab === 'custom' && Object.keys(settingsProblems(prefs.custom)).length > 0);
  useKeepPage(running ? 'work' : phase.kind === 'end' || unsaved ? 'view' : null);

  // Decided from a flag before the first paint (no flash for returning players), then checked against the database.
  const [first, setFirst] = useState(() => !localStorage.getItem('zt.returning') && getSyncStatus().state !== 'idle');
  const [standing, setStanding] = useState<Standing | null>(null);
  useEffect(() => {
    if (running) return;
    let live = true;
    loadStanding(device)
      .then((s) => {
        if (!live) return;
        setStanding(s);
        if (s.played) {
          localStorage.setItem('zt.returning', '1');
          setFirst(false);
        }
      })
      .catch(() => undefined); // storage blocked: the game still works, there is just nothing to show
    return () => {
      live = false;
    };
  }, [device, running]);

  const start = useCallback(
    async (make: Make, launch: DrillLaunch | null = null) => {
      if (prefs.device === 'mobile' && prefs.phoneKeyboard) openPhoneKeyboard();
      const release = keepPage('work'); // a drill reads its history first; the round counts from the key press
      try {
        const cfg = await make();
        setAgain({ make, launch });
        setConfig(cfg);
        setPhase((p) => ({ kind: 'run', key: (p.kind === 'run' ? p.key : 0) + 1 }));
      } finally {
        setTimeout(release, 100); // by then the round holds the page itself
      }
    },
    [prefs.device, prefs.phoneKeyboard],
  );

  const startDrill = useCallback(
    (focus: FocusSpec | null, durationSec = prefs.drill.durationSec) => {
      const launch = makeLaunch(device, { ...prefs.drill, durationSec }, focus);
      void start(launch.make, launch);
    },
    [device, prefs.drill, start],
  );
  const drillNow = useCallback((focus: FocusSpec) => startDrill(focus, SHORT_DRILL_SEC), [startDrill]);

  // Before paint, so the navigation comes and goes in the same frame as the round.
  // Also when the browser's Back button leaves in the middle of a round.
  useLayoutEffect(() => {
    onRunningChange(running);
    return () => onRunningChange(false);
  }, [running, onRunningChange]);

  // Hand-off from the Progress page.
  useEffect(() => {
    const intent = takeIntent();
    if (!intent) return;
    if ('start' in intent) void start(classicConfig);
    else if ('drill' in intent) drillNow(intent.drill);
    else setTab(intent.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restart = useCallback(() => {
    if (again) void start(again.make, again.launch);
  }, [again, start]);
  const toReady = useCallback(() => {
    setPhase({ kind: 'ready' });
    window.scrollTo(0, 0);
  }, []);

  if (phase.kind === 'run' && config) {
    const end = (result: RunResult, aborted: boolean) => {
      setPhase({ kind: 'end', result, aborted });
      window.scrollTo(0, 0);
      onRunSaved();
    };
    return (
      <GameScreen
        key={phase.key}
        config={config}
        device={device}
        phoneKeyboard={prefs.phoneKeyboard}
        onFinish={(r) => end(r, false)}
        onAbort={(r) => end(r, true)}
        onRestart={() => {
          // Same bookkeeping as stopping a drill and starting it again.
          const cur = again?.launch?.current;
          if (cur) void saveCarryOver(cur.source.queue.carryOver()).catch(() => undefined);
          onRunSaved();
          restart();
        }}
      />
    );
  }

  const ended = phase.kind === 'end' ? phase : null;
  // The round that just ended may still be on its way to the database.
  const justScored = ended && !ended.aborted && ended.result.session.mode === 'classic' ? ended.result.session.score : null;
  const stored = standing && bestOf(standing.finished, { mode: 'classic' });
  const best = justScored === null ? stored : Math.max(justScored, stored ?? 0);

  return (
    <>
      {ended ? (
        <EndScreen result={ended.result} aborted={ended.aborted} drill={again?.launch ?? null} onRestart={restart} onReady={toReady} onDrill={drillNow} />
      ) : (
        <Ready
          tab={tab}
          setTab={setTab}
          prefs={prefs}
          setPrefs={setPrefs}
          device={device}
          standing={standing}
          first={first}
          onDrill={drillNow}
          onStart={(t, focus) => {
            if (t === 'classic') void start(classicConfig);
            else if (t === 'custom') void start(() => customConfig(prefs.custom));
            else startDrill(t === 'focus' ? focus : null);
          }}
        />
      )}
      <HomeBelow
        best={best}
        onDrill={drillNow}
        onPlay={() => {
          toReady();
          requestAnimationFrame(() => document.getElementById('start-round')?.focus({ preventScroll: true }));
        }}
      />
    </>
  );
}
