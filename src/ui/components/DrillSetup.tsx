import { useEffect, useMemo, useState } from 'react';
import { categoryLabel, isLeafCategory } from '../../core/categories';
import type { DeviceType } from '../../core/types';
import type { WeaknessResult } from '../../analytics/weakness';
import type { RunConfig } from './GameScreen';
import { drillSettings, loadHistory, prepareDrill, resolveTarget, type PreparedDrill } from '../../drill/launch';
import { ADD_FEATURES, SUB_FEATURES, describeFocus, focusPool, type FocusSpec } from '../../drill/focus';
import { reviewCount } from '../../drill/reviewStore';
import { slowestFacts } from '../../analytics/dashboard';
import type { Prefs } from '../prefs';
import { fmtMs } from '../format';
import { InfoTip } from './InfoTip';
import { plainLabel } from '../../analytics/verdict';

export interface DrillLaunch {
  kind: 'drill' | 'focus';
  make: () => Promise<RunConfig>;
  /** Set by make() for the run in progress; used by the end-screen summary. */
  current: PreparedDrill | null;
}

interface Props {
  kind: 'drill' | 'focus';
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  device: DeviceType;
  onStart: (l: DrillLaunch) => void;
  /** Optional preset coming from the dashboard. */
  initialFocus?: FocusSpec | null;
}

const DURATIONS = [60, 120, 300, 600];

export function makeLaunch(kind: 'drill' | 'focus', device: DeviceType, prefs: Prefs, focus: FocusSpec | null): DrillLaunch {
  const launch: DrillLaunch = {
    kind,
    current: null,
    make: async () => {
      const prep = await prepareDrill(device, prefs.drill, focus);
      launch.current = prep;
      return { mode: prep.mode, settings: drillSettings(prep.durationSec), source: prep.source, label: prep.label };
    },
  };
  return launch;
}

export function DrillSetup({ kind, prefs, setPrefs, device, onStart, initialFocus }: Props) {
  const [weak, setWeak] = useState<{ w: WeaknessResult; targetMs: number; n: number; slowKeys: string[] } | null>(null);
  const [reviews, setReviews] = useState<{ due: number; total: number } | null>(null);
  const d = prefs.drill;

  useEffect(() => {
    let live = true;
    void (async () => {
      const h = await loadHistory(device);
      const { base, targetMs } = resolveTarget(h, d);
      const slowKeys = slowestFacts(h, 2, 25).map((f) => f.key);
      if (live) setWeak({ w: base, targetMs, n: h.length, slowKeys });
      const rc = await reviewCount();
      if (live) setReviews(rc);
    })();
    return () => {
      live = false;
    };
  }, [device, d]);

  const setDrill = (patch: Partial<typeof d>) => setPrefs({ ...prefs, drill: { ...d, ...patch } });
  const median = weak?.w.globalMedianMs;

  const common = (
    <>
      <div className="form-row">
        <span className="form-label">Duration</span>
        <div className="form-ctl">
          <div className="seg" role="group" aria-label="Duration">
            {DURATIONS.map((sec) => (
              <button key={sec} type="button" aria-pressed={d.durationSec === sec} onClick={() => setDrill({ durationSec: sec })}>
                {sec >= 120 ? `${sec / 60} min` : `${sec} s`}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="form-row">
        <span className="form-label">
          Graduate at
          <InfoTip label="About graduation">A category graduates once its recent median beats this target; graduated categories are drawn far less often.</InfoTip>
        </span>
        <div className="form-ctl">
          <select
            className="select"
            aria-label="Graduation target"
            value={d.targetMs !== null ? 'abs' : String(d.targetFactor)}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'abs') setDrill({ targetMs: Math.round((median && Number.isFinite(median) ? median : 3000) * 0.9) });
              else setDrill({ targetMs: null, targetFactor: +v });
            }}
          >
            <option value="1">My overall median</option>
            <option value="0.9">90% of my median</option>
            <option value="0.8">80% of my median</option>
            <option value="0.7">70% of my median</option>
            <option value="abs">A fixed time</option>
          </select>
          {d.targetMs !== null && (
            <span className="range">
              <input className="field field-num" type="number" name="n1" autoComplete="off" inputMode="numeric" step={50} aria-label="Target in milliseconds" value={d.targetMs} onChange={(e) => setDrill({ targetMs: Math.max(200, +e.target.value) })} />
              <span className="t3">ms</span>
            </span>
          )}
          {weak && <span className="t2 tnum">{fmtMs(weak.targetMs)} per problem</span>}
        </div>
      </div>
    </>
  );

  if (kind === 'drill') {
    const top = weak ? weak.w.categories.filter((c) => isLeafCategory(c.key) && c.n >= 2).slice(0, 6) : [];
    return (
      <div className="drill">
        <p className="start-rule">
          Seven in ten problems aim at your weakest categories and slowest facts; the rest are Classic.
          <InfoTip label="How the drill picks problems">
            Weakness combines each category’s recent median time and error rate, with recent problems counting more. Missed or slow facts come back after 3, 10 and 30 problems, then in your next session.
          </InfoTip>
        </p>
        <div className="form">{common}</div>
        {weak && weak.n < 100 && <p className="t2">Only {weak.n} problems logged so far. A few Classic runs first will sharpen the targeting.</p>}
        {top.length > 0 && (
          <table className="tbl drill-top">
            <thead>
              <tr>
                <th>This drill will target</th>
                <th className="r">Median</th>
                <th className="r">vs typical</th>
              </tr>
            </thead>
            <tbody>
              {top.map((c) => (
                <tr key={c.key}>
                  <td>{plainLabel(c.key, categoryLabel)}</td>
                  <td className="r">{fmtMs(c.medianMs)}</td>
                  <td className="r num down">{c.weakness.toFixed(1)}×</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {reviews && reviews.total > 0 && (
          <p className="small t2">
            {reviews.due} of {reviews.total} spaced-repetition {reviews.total === 1 ? 'fact is' : 'facts are'} due now.
          </p>
        )}
        <div className="start-go">
          <button className="btn btn-primary btn-go" onClick={() => onStart(makeLaunch('drill', device, prefs, null))}>
            Start drill
          </button>
        </div>
      </div>
    );
  }

  return <FocusBuilder common={common} slowKeys={weak?.slowKeys ?? []} initial={initialFocus ?? null} onStart={(spec) => onStart(makeLaunch('focus', device, prefs, spec))} />;
}

function FocusBuilder({
  common,
  slowKeys,
  initial,
  onStart,
}: {
  common: React.ReactNode;
  slowKeys: string[];
  initial: FocusSpec | null;
  onStart: (s: FocusSpec) => void;
}) {
  const [op, setOp] = useState<'mul' | 'div' | 'add' | 'sub' | 'facts'>(initial ? (initial.kind === 'facts' ? 'facts' : initial.op) : 'mul');
  const [factors, setFactors] = useState<number[]>(initial?.kind === 'muldiv' ? initial.factors : [7, 8]);
  const [bMin, setBMin] = useState(initial?.kind === 'muldiv' ? initial.bMin : 13);
  const [bMax, setBMax] = useState(initial?.kind === 'muldiv' ? initial.bMax : 50);
  const [features, setFeatures] = useState<string[]>(initial?.kind === 'addsub' ? initial.features : ['carry']);

  const spec: FocusSpec = useMemo(() => {
    if (op === 'facts') return { kind: 'facts', keys: slowKeys };
    if (op === 'mul' || op === 'div') return { kind: 'muldiv', op, factors, bMin, bMax };
    return { kind: 'addsub', op, features };
  }, [op, factors, bMin, bMax, features, slowKeys]);
  const poolSize = useMemo(() => focusPool(spec).length, [spec]);
  const feats = op === 'add' ? ADD_FEATURES : SUB_FEATURES;

  return (
    <div className="focus">
      <p className="start-rule">Drill one area only. Missed or slow facts still come back through spaced repetition.</p>
      <div className="form">
        <div className="form-row">
          <span className="form-label">Practice</span>
          <div className="form-ctl">
            <div className="seg" role="group" aria-label="Operation">
              {(
                [
                  ['mul', '×'],
                  ['div', '÷'],
                  ['add', '+'],
                  ['sub', '−'],
                  ['facts', 'My 25 slowest facts'],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" className={k === 'facts' ? '' : 'seg-sym'} aria-pressed={op === k} aria-label={k === 'facts' ? undefined : { mul: 'Multiplication', div: 'Division', add: 'Addition', sub: 'Subtraction' }[k]} onClick={() => setOp(k)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
        {(op === 'mul' || op === 'div') && (
          <>
            <div className="form-row">
              <span className="form-label">{op === 'mul' ? 'Small factor' : 'Divisor'}</span>
              <div className="form-ctl toggles" role="group" aria-label={op === 'mul' ? 'Small factors' : 'Divisors'}>
                {Array.from({ length: 11 }, (_, i) => i + 2).map((f) => (
                  <button key={f} type="button" className="toggle" aria-pressed={factors.includes(f)} onClick={() => setFactors(factors.includes(f) ? factors.filter((x) => x !== f) : [...factors, f])}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-row">
              <span className="form-label">{op === 'mul' ? 'Other factor' : 'Answer'}</span>
              <div className="form-ctl">
                <span className="range">
                  <input className="field field-num" type="number" name="n2" autoComplete="off" inputMode="numeric" aria-label="From" value={bMin} onChange={(e) => setBMin(+e.target.value)} />
                  <span className="t3">to</span>
                  <input className="field field-num" type="number" name="n3" autoComplete="off" inputMode="numeric" aria-label="To" value={bMax} onChange={(e) => setBMax(+e.target.value)} />
                </span>
                <span className="quick" role="group" aria-label="Quick ranges">
                  {[
                    [2, 12],
                    [13, 20],
                    [21, 50],
                    [51, 100],
                  ].map(([lo, hi]) => (
                    <button key={`${lo}-${hi}`} type="button" className="link link-quiet" onClick={() => (setBMin(lo), setBMax(hi))}>
                      {lo}–{hi}
                    </button>
                  ))}
                </span>
              </div>
            </div>
          </>
        )}
        {(op === 'add' || op === 'sub') && (
          <div className="form-row">
            <span className="form-label">Must have</span>
            <div className="form-ctl toggles">
              {feats.map((f) => (
                <label key={f.key} className="check">
                  <input type="checkbox" checked={features.includes(f.key)} onChange={() => setFeatures(features.includes(f.key) ? features.filter((x) => x !== f.key) : [...features, f.key])} /> {f.label}
                </label>
              ))}
            </div>
          </div>
        )}
        {common}
      </div>
      <p className="small t2 tnum">
        {describeFocus(spec).replace(/(\d)-(\d)/g, '$1–$2')}: {poolSize} distinct problems.
      </p>
      <div className="start-go">
        <button className="btn btn-primary btn-go" disabled={poolSize === 0} onClick={() => onStart(spec)}>
          Start focus
        </button>
      </div>
    </div>
  );
}
