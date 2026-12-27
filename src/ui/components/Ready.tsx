import { Button } from '../kit/Button';
import { Tabs } from '../kit/Tabs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CLASSIC_SETTINGS, sanitizeSettings, settingsProblems } from '../../core/settings';
import { OPS, OP_SYMBOL, type DeviceType, type Op } from '../../core/types';
import { focusPool, type FocusSpec } from '../../drill/focus';
import { Board } from './Board';
import { DrillSetup } from './DrillSetup';
import { InputChoice } from './InputChoice';
import { Rise } from './Words';
import { smooth } from '../motion';
import { SettingsPanel } from './SettingsPanel';
import { CLASSIC_SHAPE, shapeOfSettings } from '../shape';
import type { Prefs } from '../prefs';
import type { Standing } from '../standing';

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
export function Ready({ tab, setTab, prefs, setPrefs, device, standing, first, onStart }: Props) {
  const [focus, setFocus] = useState<FocusSpec | null>(null);
  const custom = useMemo(() => sanitizeSettings(prefs.custom), [prefs.custom]);
  const pool = useMemo(() => (focus ? focusPool(focus) : []), [focus]);
  const wrong = useMemo(() => settingsProblems(prefs.custom), [prefs.custom]);
  const blocked = (tab === 'focus' && pool.length === 0) || (tab === 'custom' && Object.keys(wrong).length > 0);

  const ops: Op[] = tab === 'custom' ? OPS.filter((o) => prefs.custom.ops[o]) : tab === 'focus' ? OPS.filter((o) => pool.some((p) => p.op === o)) : [...OPS];
  const seconds = tab === 'classic' ? CLASSIC_SETTINGS.durationSec : tab === 'custom' ? (wrong.durationSec ? '–' : custom.durationSec) : prefs.drill.durationSec;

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
      <h1 className="sr-only">Zetamac trainer</h1>
      <div className="stage">
        <Board
          shape={tab === 'custom' ? shapeOfSettings(custom) : CLASSIC_SHAPE}
          time={seconds}
          score={0}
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
        {first ? (
          <p className="pitch">
            <Rise id="pitch" text="Timed arithmetic that finds the problems you’re slow on." />
          </p>
        ) : (
          <p className="standing"><span>{standing && <StandingLine s={standing} />}</span></p>
        )}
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

function StandingLine({ s }: { s: Standing }) {
  return (
    <>
      {s.best !== null ? (
        <>
          Best score <span className="own">{s.best}</span>.
        </>
      ) : (
        'No Classic score yet.'
      )}
      {s.weakest && (
        <>
          {' '}
          Slowest on <span className="own">{s.weakest}</span>.
        </>
      )}
    </>
  );
}
