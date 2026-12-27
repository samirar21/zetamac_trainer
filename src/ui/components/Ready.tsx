import { Button } from '../kit/Button';
import { Tabs } from '../kit/Tabs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CLASSIC_SETTINGS, sanitizeSettings } from '../../core/settings';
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
  { id: 'input', label: 'Input' },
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

/** The first screen: the game, waiting for Enter. */
export function Ready({ tab, setTab, prefs, setPrefs, device, standing, first, onStart }: Props) {
  const [focus, setFocus] = useState<FocusSpec | null>(null);
  const [input, setInput] = useState(false);
  const custom = useMemo(() => sanitizeSettings(prefs.custom), [prefs.custom]);
  const pool = useMemo(() => (focus ? focusPool(focus) : []), [focus]);
  const blocked = tab === 'focus' && pool.length === 0;

  const ops: Op[] = tab === 'custom' ? OPS.filter((o) => custom.ops[o]) : tab === 'focus' ? OPS.filter((o) => pool.some((p) => p.op === o)) : [...OPS];
  const seconds = tab === 'classic' ? CLASSIC_SETTINGS.durationSec : tab === 'custom' ? custom.durationSec : prefs.drill.durationSec;

  const go = () => {
    if (!blocked) onStart(tab, focus);
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || window.scrollY > window.innerHeight / 2) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(t.tagName)) return;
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
        <Tabs className="ready-modes" label="Round type" items={TABS} value={input ? 'input' : tab} onSelect={(t) => (t === 'input' ? setInput(true) : (setInput(false), setTab(t)))} />
        {input && (
          <div className="ready-panel" key="input">
            <InputChoice prefs={prefs} setPrefs={setPrefs} />
          </div>
        )}
        {/* Kept while Input is open: it holds what the round will ask. */}
        {tab !== 'classic' && (
          <div className="ready-panel" key={tab} hidden={input}>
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
            <Rise id="pitch" reach={0} text="Timed arithmetic that finds the problems you’re slow on." />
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
