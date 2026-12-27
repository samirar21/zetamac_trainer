import { Button } from '../kit/Button';
import { Tabs } from '../kit/Tabs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CLASSIC_SETTINGS, sanitizeSettings, settingsProblems } from '../../core/settings';
import { OPS, OP_SYMBOL, type DeviceType, type Op } from '../../core/types';
import { focusPool, type FocusSpec } from '../../drill/focus';
import { Board } from './Board';
import { DrillSetup } from './DrillSetup';
import { InputChoice } from './InputChoice';
import { smooth } from '../motion';
import { SettingsPanel } from './SettingsPanel';
import { CLASSIC_SHAPE, shapeOfSettings } from '../shape';
import type { Prefs } from '../prefs';
import { bestOf, type Standing, type Upcoming } from '../standing';

export type Tab = 'classic' | 'custom' | 'drill' | 'focus';
const TABS = [
  { id: 'classic', label: 'Classic' },
  { id: 'custom', label: 'Custom' },
  { id: 'drill', label: 'Drill' },
  { id: 'focus', label: 'Focus' },
] as const;

interface Props {
  tab: Tab;
  setTab: (t: Tab) => void;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  device: DeviceType;
  standing: Standing | null;
  /** Nothing has been played in this browser yet. */
  first: boolean;
  onStart: (tab: Tab, focus: FocusSpec | null) => void;
  /** Starts the short drill on one type. */
  onDrill: (focus: FocusSpec) => void;
}

/**
 * Whether Enter means "start" where the focus is. Yes on the page itself, on the round type already chosen
 * (a click leaves the focus there), and in a Custom field. Any other control keeps its own Enter.
 */
export function enterStarts(target: EventTarget | null): boolean {
  const t = target instanceof Element ? target : null;
  if (t?.closest('.ready-modes [data-on]')) return true;
  if (t?.matches('input') && t.closest('[data-panel="custom"]')) return true;
  return !t?.closest('input, select, textarea, button, a, [role="listbox"]') && window.scrollY <= window.innerHeight / 2;
}

/** The first screen: the game, waiting for Enter. */
export function Ready({ tab, setTab, prefs, setPrefs, device, standing, first, onStart, onDrill }: Props) {
  const [focus, setFocus] = useState<FocusSpec | null>(null);
  const custom = useMemo(() => sanitizeSettings(prefs.custom), [prefs.custom]);
  const pool = useMemo(() => (focus ? focusPool(focus) : []), [focus]);
  const wrong = useMemo(() => settingsProblems(prefs.custom), [prefs.custom]);
  const blocked = (tab === 'focus' && pool.length === 0) || (tab === 'custom' && Object.keys(wrong).length > 0);

  const ops: Op[] = tab === 'custom' ? OPS.filter((o) => prefs.custom.ops[o]) : tab === 'focus' ? OPS.filter((o) => pool.some((p) => p.op === o)) : [...OPS];
  const seconds = tab === 'classic' ? CLASSIC_SETTINGS.durationSec : tab === 'custom' ? (wrong.durationSec ? '–' : custom.durationSec) : prefs.drill.durationSec;

  const next: Upcoming | null =
    tab === 'classic' ? { mode: 'classic' } : tab === 'custom' ? (blocked ? null : { mode: 'custom', settings: custom }) : tab === 'drill' ? { mode: 'drill', durationSec: prefs.drill.durationSec } : focus && { mode: 'focus', durationSec: prefs.drill.durationSec, focus };
  const best = standing && next ? bestOf(standing.finished, next) : null;
  const slowest = standing?.slowest;

  const go = () => {
    if (!blocked) onStart(tab, focus);
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !enterStarts(e.target)) return;
      e.preventDefault();
      goRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <section className="first" aria-label="Game">
      <div className="stage">
        <div className={`headline ${first ? '' : 'is-compact'}`}>
          <h1>A 2-minute mental math test that finds what you’re slow on.</h1>
          {first && <p>Based on Zetamac, the arithmetic speed test popular with quant trading applicants.</p>}
        </div>
        <Board
          shape={tab === 'custom' ? shapeOfSettings(custom) : CLASSIC_SHAPE}
          time={seconds}
          score={0}
          own={{
            best: best === null ? '–' : <span className="own">{best}</span>,
            slowest: slowest ? (
              <button type="button" className="meter-drill" title="Start a one-minute drill" aria-label={`Slowest on ${slowest.name}. Start a drill.`} onClick={() => onDrill(slowest.drill)}>
                {slowest.name}
              </button>
            ) : (
              '–'
            ),
          }}
          problem={
            <div className="prob prob-idle" aria-hidden="true">
              {ops.length ? ops.map((o) => OP_SYMBOL[o]).join(' ') : '\u200b'}
            </div>
          }
        />
        <div className="ready-go">
          <Button id="start-round" variant="primary" shortcut="Enter" onClick={go} disabled={blocked}>
            Start round
          </Button>
        </div>
        <div className="ready-controls">
          <Tabs className="ready-modes" label="Round type" items={TABS} value={tab} onSelect={setTab} />
          <InputChoice prefs={prefs} setPrefs={setPrefs} />
        </div>
        {tab !== 'classic' && (
          <div className="ready-panel" key={tab} data-panel={tab}>
            {tab === 'custom' ? (
              <SettingsPanel value={prefs.custom} onChange={(c) => setPrefs({ ...prefs, custom: c })} />
            ) : (
              <DrillSetup key={tab} kind={tab} prefs={prefs} setPrefs={setPrefs} device={device} onFocus={setFocus} />
            )}
          </div>
        )}
      </div>
      <div className="first-foot">
        <p className="quiet note keys-only">R restarts, Esc stops</p>
        <a
          className="link"
          href="#how"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('how')?.scrollIntoView({ behavior: smooth() });
            document.getElementById('how')?.focus({ preventScroll: true });
          }}
        >
          How it works
        </a>
      </div>
    </section>
  );
}
