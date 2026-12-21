import { useCallback, useEffect, useMemo, useState } from 'react';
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
  const [tab, setTab] = useState<Tab>(preset ? 'focus' : 'classic');
  const [phase, setPhase] = useState<Phase>({ kind: 'menu' });
  const [config, setConfig] = useState<RunConfig | null>(null);
  /** Rebuilds a fresh config (fresh problem source) for "restart". */
  const [factory, setFactory] = useState<(() => Promise<RunConfig> | RunConfig) | null>(null);
  const [drillLaunch, setDrillLaunch] = useState<DrillLaunch | null>(null);
  const device = useMemo(() => resolveDevice(prefs.device), [prefs.device]);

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

  return (
    <div className="menu">
      <div className="tabs" role="tablist">
        {(['classic', 'custom', 'drill', 'focus'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'classic' && (
        <section className="panel">
          <h2>Classic</h2>
          <p className="muted">
            Exact Zetamac defaults: + and − with 2–100, × and ÷ with 2–12 × 2–100, 120 seconds. Scores are comparable to zetamac.com.
          </p>
          <button className="primary big" onClick={() => void startClassic()}>
            Start Classic <kbd>Enter</kbd>
          </button>
        </section>
      )}

      {tab === 'custom' && (
        <section className="panel">
          <h2>Custom</h2>
          <SettingsPanel
            value={prefs.custom}
            onChange={(custom) => setPrefs({ ...prefs, custom })}
          />
          <button className="primary big" onClick={() => void start(() => customConfig(prefs.custom))}>
            Start custom
          </button>
        </section>
      )}

      {(tab === 'drill' || tab === 'focus') && (
        <DrillSetup
          key={`${tab}-${presetRev}`}
          kind={tab}
          prefs={prefs}
          setPrefs={setPrefs}
          device={device}
          initialFocus={tab === 'focus' ? preset : null}
          onStart={(launch) => void start(launch.make, launch)}
        />
      )}

      <p className="muted small device-note">
        Device: <b>{device}</b>
        {prefs.device === 'auto' ? ' (auto-detected)' : ''} ·{' '}
        <select
          value={prefs.device}
          onChange={(e) => setPrefs({ ...prefs, device: e.target.value as Prefs['device'] })}
          aria-label="Device type"
        >
          <option value="auto">auto</option>
          <option value="desktop">desktop (keyboard)</option>
          <option value="mobile">mobile (on-screen pad)</option>
        </select>
      </p>
    </div>
  );
}
