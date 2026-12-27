import { Button } from '../kit/Button';
import { Menu } from '../kit/Menu';
import { Tabs } from '../kit/Tabs';
import { useEffect, useMemo, useState } from 'react';
import { categoryLabel, isLeafCategory } from '../../core/categories';
import type { DeviceType } from '../../core/types';
import type { WeaknessResult } from '../../analytics/weakness';
import type { RunConfig } from './GameScreen';
import { drillSettings, loadHistory, prepareDrill, resolveTarget, type PreparedDrill } from '../../drill/launch';
import { ADD_FEATURES, SUB_FEATURES, focusPool, type FocusSpec } from '../../drill/focus';
import { slowestFacts } from '../../analytics/dashboard';
import type { DrillPrefs, Prefs } from '../prefs';
import { plainLabel } from '../../analytics/verdict';
import { CLASSIC_SHAPE, shapeOfPool } from '../shape';
import { plural, secs } from '../kit/kit';

export interface DrillLaunch {
  make: () => Promise<RunConfig>;
  /** Set by make() for the round in progress; used by the result screen. */
  current: PreparedDrill | null;
}

/** One shared empty list: a new one on every render would restart the effect that reports the choice. */
const NO_KEYS: string[] = [];
const LENGTHS = [60, 120, 300, 600].map((id) => ({ id, label: `${id / 60} min` }));
const TARGETS = [
  ['1', 'My median'],
  ['0.9', '90% of my median'],
  ['0.8', '80% of my median'],
  ['0.7', '70% of my median'],
  ['abs', 'A fixed time'],
] as const;

export function makeLaunch(device: DeviceType, drill: DrillPrefs, focus: FocusSpec | null): DrillLaunch {
  const shape = focus ? shapeOfPool(focusPool(focus)) : CLASSIC_SHAPE;
  const launch: DrillLaunch = {
    current: null,
    make: async () => {
      const prep = await prepareDrill(device, drill, focus);
      launch.current = prep;
      return { mode: prep.mode, settings: drillSettings(prep.durationSec), source: prep.source, label: prep.label, shape };
    },
  };
  return launch;
}

interface Props {
  kind: 'drill' | 'focus';
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  device: DeviceType;
  /** Reports the chosen problems (Focus only). */
  onFocus: (s: FocusSpec) => void;
}

export function DrillSetup({ kind, prefs, setPrefs, device, onFocus }: Props) {
  const [weak, setWeak] = useState<{ w: WeaknessResult; targetMs: number; n: number; slowKeys: string[] } | null>(null);
  const d = prefs.drill;

  useEffect(() => {
    let live = true;
    void loadHistory(device)
      .then((h) => {
        const { base, targetMs } = resolveTarget(h, d);
        if (live) setWeak({ w: base, targetMs, n: h.length, slowKeys: slowestFacts(h, 2, 25).map((f) => f.key) });
      })
      .catch(() => undefined); // no history: the drill still works, it just isn't aimed yet
    return () => {
      live = false;
    };
  }, [device, d]);

  const setDrill = (patch: Partial<typeof d>) => setPrefs({ ...prefs, drill: { ...d, ...patch } });
  const median = weak?.w.globalMedianMs;
  const top = weak ? weak.w.categories.filter((c) => isLeafCategory(c.key) && c.n >= 2).slice(0, 3) : [];

  return (
    <>
      <p className="panel-note">{kind === 'drill' ? 'Seven in ten problems come from the types you’re slowest on. The rest are Classic.' : 'Practice only the problems you choose. The ones you miss come back.'}</p>
      <div className="form">
        {kind === 'focus' && <FocusBuilder slowKeys={weak?.slowKeys ?? NO_KEYS} onChange={onFocus} />}
        <div className="form-row">
          <span id="len">Length</span>
          <Tabs labelledBy="len" items={LENGTHS} value={d.durationSec} onSelect={(durationSec) => setDrill({ durationSec })} />
        </div>
        <div className="form-row">
          <span aria-hidden="true">Target time</span>
          <div className="form-ctl">
            <Menu
              label="Target time"
              hideLabel
              value={d.targetMs !== null ? 'abs' : String(d.targetFactor)}
              options={TARGETS}
              onChange={(v) => {
                if (v === 'abs') setDrill({ targetMs: Math.round((median && Number.isFinite(median) ? median : 3000) * 0.9) });
                else setDrill({ targetMs: null, targetFactor: +v });
              }}
            />
            {d.targetMs !== null ? (
              <span className="range">
                <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" step={50} aria-label="Target in milliseconds" value={d.targetMs} onChange={(e) => setDrill({ targetMs: Math.max(200, +e.target.value) })} />
                <span className="quiet">ms</span>
              </span>
            ) : (
              weak && <span className="quiet">{secs(weak.targetMs)}</span>
            )}
          </div>
        </div>
      </div>
      {kind === 'drill' && weak && (
        <div className="panel-more">
          {top.length > 0 ? (
            <p>
              Aimed at <span className="own">{top.map((c) => plainLabel(c.key, categoryLabel)).join('; ')}</span>.
            </p>
          ) : null}
          {weak.n < 100 && <p className="quiet">{weak.n === 0 ? 'Play a Classic round first and the drill will know what to aim at.' : `Based on ${plural(weak.n, 'problem')} so far. A few Classic rounds will sharpen it.`}</p>}
        </div>
      )}
    </>
  );
}

const PRACTICE = [
  { id: 'mul', label: 'Multiplication' },
  { id: 'div', label: 'Division' },
  { id: 'add', label: 'Addition' },
  { id: 'sub', label: 'Subtraction' },
  { id: 'facts', label: 'My 25 slowest' },
] as const;
const FEATURE_NAMES: Record<string, string> = {
  carry: 'Carrying', doubleCarry: 'Carrying twice', bothOver50: 'Both over 50', cross100: 'Crossing 100', onesMake10: 'Ones make 10', oneDigit: 'One-digit number', borrow: 'Borrowing', fromRound: 'From a round number',
};

function FocusBuilder({ slowKeys, onChange }: { slowKeys: string[]; onChange: (s: FocusSpec) => void }) {
  const [op, setOp] = useState<'mul' | 'div' | 'add' | 'sub' | 'facts'>('mul');
  const [factors, setFactors] = useState<number[]>([7, 8]);
  const [bMin, setBMin] = useState(13);
  const [bMax, setBMax] = useState(50);
  const [features, setFeatures] = useState<string[]>(['carry']);

  const spec: FocusSpec = useMemo(() => {
    if (op === 'facts') return { kind: 'facts', keys: slowKeys };
    if (op === 'mul' || op === 'div') return { kind: 'muldiv', op, factors, bMin, bMax };
    const known = (op === 'add' ? ADD_FEATURES : SUB_FEATURES).map((f) => f.key as string);
    return { kind: 'addsub', op, features: features.filter((f) => known.includes(f)) };
  }, [op, factors, bMin, bMax, features, slowKeys]);
  const size = useMemo(() => focusPool(spec).length, [spec]);
  useEffect(() => onChange(spec), [spec, onChange]);
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  return (
    <>
      <div className="form-row">
        <span id="practice">Practice</span>
        <Tabs labelledBy="practice" items={PRACTICE} value={op} onSelect={setOp} />
      </div>
      {(op === 'mul' || op === 'div') && (
        <>
          <div className="form-row">
            <span id="factors">{op === 'mul' ? 'Small factor' : 'Divide by'}</span>
            <div className="form-ctl toggles" role="group" aria-labelledby="factors">
              {Array.from({ length: 11 }, (_, i) => i + 2).map((f) => (
                <Button key={f} variant="choice" aria-pressed={factors.includes(f)} onClick={() => setFactors(flip(factors, f))}>
                  {f}
                </Button>
              ))}
            </div>
          </div>
          <div className="form-row">
            <span>{op === 'mul' ? 'Other factor' : 'Answer'}</span>
            <div className="form-ctl">
              <span className="range">
                <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label="From" value={bMin} onChange={(e) => setBMin(+e.target.value)} />
                <span className="quiet">to</span>
                <input className="field field-num" type="number" autoComplete="off" inputMode="numeric" aria-label="To" value={bMax} onChange={(e) => setBMax(+e.target.value)} />
              </span>
            </div>
          </div>
        </>
      )}
      {(op === 'add' || op === 'sub') && (
        <div className="form-row">
          <span id="must">Must include</span>
          <div className="form-ctl" role="group" aria-labelledby="must">
            {(op === 'add' ? ADD_FEATURES : SUB_FEATURES).map((f) => (
              <label key={f.key} className="check">
                <input type="checkbox" checked={features.includes(f.key)} onChange={() => setFeatures(flip(features, f.key as string))} /> {FEATURE_NAMES[f.key]}
              </label>
            ))}
          </div>
        </div>
      )}
      <p className={size ? 'quiet' : ''} role="status">
        {size
          ? `${plural(size, 'different problem')}.`
          : op === 'facts'
            ? 'No slow problems yet. Play a few Classic rounds, then come back.'
            : op === 'mul' || op === 'div'
              ? 'Choose at least one number to practice.'
              : 'No problem fits all of these. Clear one.'}
      </p>
    </>
  );
}
