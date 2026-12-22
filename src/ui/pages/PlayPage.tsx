import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CLASSIC_SETTINGS, cloneSettings, sanitizeSettings } from '../../core/settings';
import { generateProblem } from '../../core/generator';
import { defaultRng } from '../../core/rng';
import type { GameSettings } from '../../core/types';
import { GameScreen, type RunConfig, type RunResult } from '../components/GameScreen';
import { EndScreen } from '../components/EndScreen';
import { SettingsPanel } from '../components/SettingsPanel';
import { DrillSetup, type DrillLaunch } from '../components/DrillSetup';
import type { Prefs } from '../prefs';
import type { FocusSpec } from '../../drill/focus';
import { resolveDevice } from '../prefs';
import { takeFocusPreset } from '../../drill/preset';
import { takeIntent } from '../intent';
import { readParam, writeParam } from '../urlState';
import { SettingsPopover } from '../components/SettingsPopover';
import { classicScores } from '../../logging/repo';
import { getSyncStatus } from '../../sync/scheduler';
import type { Session } from '../../core/types';

const Intro = lazy(() => import('../components/Intro'));

type Tab = 'classic' | 'custom' | 'drill' | 'focus';
type Phase = { kind: 'menu' } | { kind: 'run'; key: number } | { kind: 'end'; result: RunResult; aborted: boolean };

export function classicConfig(): RunConfig {
  const settings = cloneSettings(CLASSIC_SETTINGS);
  return { mode: 'classic', settings, source: { next: () => generateProblem(settings, defaultRng) } };
}

export function customConfig(s: GameSettings): RunConfig {
  const settings = sanitizeSettings(s);
  return { mode: 'custom', settings, source: { next: () => generateProblem(settings, defaultRng) }, label: 'custom' };
}

interface Props {
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  onRunningChange: (running: boolean) => void;
  onRunSaved: () => void;
}

export function PlayPage({ prefs, setPrefs, onRunningChange, onRunSaved }: Props) {
  // A "focus →" link on the dashboard leaves a preset here.
  const [preset, setPreset] = useState<FocusSpec | null>(takeFocusPreset);
  const [presetRev, setPresetRev] = useState(0);
  const [tab, setTab] = useState<Tab>(() => {
    if (preset) return 'focus';
    const m = readParam('mode');
    return m === 'custom' || m === 'drill' || m === 'focus' ? m : 'classic';
  });
  useEffect(() => writeParam('mode', tab, 'classic'), [tab]);
  const [phase, setPhase] = useState<Phase>({ kind: 'menu' });
  const [config, setConfig] = useState<RunConfig | null>(null);
  /** Rebuilds a fresh config (fresh problem source) for "restart". */
  const [factory, setFactory] = useState<(() => Promise<RunConfig> | RunConfig) | null>(null);
  const [drillLaunch, setDrillLaunch] = useState<DrillLaunch | null>(null);
  // Re-resolved on every phase change, so a remembered keyboard applies from the next run (never mid-run).
  const device = useMemo(() => resolveDevice(prefs.device), [prefs.device, phase]);

  const start = useCallback(async (make: () => Promise<RunConfig> | RunConfig, launch: DrillLaunch | null = null) => {
    const cfg = await make();
    setFactory(() => make);
    setConfig(cfg);
    setDrillLaunch(launch);
    setPhase((p) => ({ kind: 'run', key: (p.kind === 'run' ? p.key : 0) + 1 }));
  }, []);

  const startClassic = useCallback(() => start(classicConfig), [start]);

  useEffect(() => onRunningChange(phase.kind === 'run'), [phase.kind, onRunningChange]);

  // Hand-off from other pages ("Start Classic", "Set up an adaptive drill").
  useEffect(() => {
    const intent = takeIntent();
    if (!intent) return;
    if ('start' in intent) void startClassic();
    else setTab(intent.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Menu: Enter starts Classic (unless typing in a field).
  useEffect(() => {
    if (phase.kind !== 'menu') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON')) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'c') {
        e.preventDefault();
        void startClassic();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase.kind, startClassic]);

  const restart = useCallback(() => {
    if (factory) void start(factory, drillLaunch);
  }, [factory, drillLaunch, start]);

  if (phase.kind === 'run' && config) {
    return (
      <GameScreen
        key={phase.key}
        config={config}
        device={device}
        onFinish={(result) => {
          setPhase({ kind: 'end', result, aborted: false });
          onRunSaved();
        }}
        onAbort={(result) => {
          setPhase({ kind: 'end', result, aborted: true });
          onRunSaved();
        }}
      />
    );
  }

  if (phase.kind === 'end') {
    return (
      <EndScreen
        result={phase.result}
        aborted={phase.aborted}
        drill={drillLaunch}
        onRestart={restart}
        onMenu={() => setPhase({ kind: 'menu' })}
        onClassic={startClassic}
        onDrill={(spec) => {
          setPreset(spec);
          setPresetRev((r) => r + 1);
          setTab('focus');
          setPhase({ kind: 'menu' });
        }}
      />
    );
  }

  return <Menu tab={tab} setTab={setTab} prefs={prefs} setPrefs={setPrefs} device={device} startClassic={startClassic} start={start} presetRev={presetRev} preset={preset} />;
}

const TABS: [Tab, string][] = [
  ['classic', 'Classic'],
  ['custom', 'Custom'],
  ['drill', 'Drill'],
  ['focus', 'Focus'],
];

function Menu(props: {
  tab: Tab;
  setTab: (t: Tab) => void;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  device: 'desktop' | 'mobile';
  startClassic: () => void;
  start: (make: () => Promise<RunConfig> | RunConfig, launch?: DrillLaunch | null) => Promise<void>;
  presetRev: number;
  preset: FocusSpec | null;
}) {
  const { tab, setTab, prefs, setPrefs, device, startClassic, start } = props;
  // First impression: nothing played on this browser and not signed in. Decided synchronously from a flag
  // (no flash for returning players), then confirmed against the local database.
  const [first, setFirst] = useState(() => !localStorage.getItem('zt.returning') && getSyncStatus().state !== 'idle');
  const [runs, setRuns] = useState<Session[] | null>(null);
  useEffect(() => {
    let live = true;
    void classicScores(device).then((list) => {
      if (!live) return;
      setRuns(list);
      if (list.length) {
        localStorage.setItem('zt.returning', '1');
        setFirst(false);
      }
    });
    return () => {
      live = false;
    };
  }, [device]);
  const last = runs?.[runs.length - 1];
  const best = runs?.length ? Math.max(...runs.map((r) => r.score)) : null;
  const last10 = runs?.slice(-10) ?? [];
  const avg = last10.length >= 3 ? last10.reduce((t, r) => t + r.score, 0) / last10.length : null;
  const touch = device === 'mobile';
  // First visit only: the sample answer types itself once, to show how a run works. No loop.
  const [sample, setSample] = useState('');
  useEffect(() => {
    if (!first) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setSample('376');
    const ids = ['3', '37', '376'].map((v, i) => window.setTimeout(() => setSample(v), 700 + i * 140));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [first]);

  return (
    <div className={`start ${first ? 'is-first' : ''}`}>
      {!first && <h1 className="sr-only">Zetamac trainer</h1>}
      {first && (
        <section className="intro-hero" aria-labelledby="intro-title">
          <h1 id="intro-title" className="intro-title" translate="no">
            <b>zetamac</b> trainer
          </h1>
          <p className="intro-line lead">The two-minute Zetamac arithmetic sprint, with the data to get faster: every problem timed, every weak spot named.</p>
          <div className="intro-sample" aria-hidden="true">
            <span className="intro-problem">47 × 8</span>
            <span className="intro-eq">=</span>
            <span className="intro-answer">{sample}</span>
          </div>
          <p className="intro-press t2">{touch ? 'Tap Start. Answers go in on a keypad and advance on their own.' : 'Press Enter to start. Type each answer; the next problem appears on its own.'}</p>
        </section>
      )}

      <div className="start-bar">
        <div className="seg seg-modes" role="tablist" aria-label="Mode">
          {TABS.map(([t, l]) => (
            <button key={t} role="tab" id={`tab-${t}`} aria-controls="mode-panel" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
              onKeyDown={(e) => {
                const i = TABS.findIndex(([x]) => x === tab);
                const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const next = TABS[(i + d + TABS.length) % TABS.length][0];
                setTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}>
              {l}
            </button>
          ))}
        </div>
        <SettingsPopover prefs={prefs} setPrefs={setPrefs} />
      </div>

      <div className="start-panel" id="mode-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'classic' && (
          <div className="classic">
            <p className="start-rule">Two minutes of + − × ÷ at Zetamac defaults.</p>
            <div className="start-go">
              <button className="btn btn-primary btn-go" onClick={() => void startClassic()}>
                Start <span className="kbd">Enter</span>
              </button>
            </div>
            {runs && runs.length > 0 && (
              <dl className="start-stats">
                <div>
                  <dt>Best</dt>
                  <dd className="num">{best}</dd>
                </div>
                {avg !== null && (
                  <div>
                    <dt>{last10.length === 10 ? '10-run average' : `Average of ${last10.length}`}</dt>
                    <dd className="num">{avg.toFixed(1)}</dd>
                  </div>
                )}
                <div>
                  <dt>Last run</dt>
                  <dd className="num">{last!.score}</dd>
                </div>
              </dl>
            )}
          </div>
        )}

        {tab === 'custom' && (
          <div className="custom">
            <SettingsPanel value={prefs.custom} onChange={(custom) => setPrefs({ ...prefs, custom })} />
            <div className="start-go">
              <button className="btn btn-primary btn-go" onClick={() => void start(() => customConfig(prefs.custom))}>
                Start custom
              </button>
            </div>
          </div>
        )}

        {(tab === 'drill' || tab === 'focus') && (
          <DrillSetup
            key={`${tab}-${props.presetRev}`}
            kind={tab}
            prefs={prefs}
            setPrefs={setPrefs}
            device={device}
            initialFocus={tab === 'focus' ? props.preset : null}
            onStart={(launch) => void start(launch.make, launch)}
          />
        )}
      </div>

      {first && (
        <Suspense fallback={null}>
          <Intro />
        </Suspense>
      )}
    </div>
  );
}
