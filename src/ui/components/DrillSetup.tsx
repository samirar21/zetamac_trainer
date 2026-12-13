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
    <div className="settings-row">
      <span>Duration</span>
      <select value={d.durationSec} onChange={(e) => setDrill({ durationSec: +e.target.value })}>
        {DURATIONS.map((s) => (
          <option key={s} value={s}>
            {s >= 120 ? `${s / 60} min` : `${s} s`}
          </option>
        ))}
      </select>
      <span>Graduation target</span>
      <select
        value={d.targetMs !== null ? 'abs' : String(d.targetFactor)}
        onChange={(e) => {
          const v = e.target.value;
          if (v === 'abs') setDrill({ targetMs: Math.round((median && Number.isFinite(median) ? median : 3000) * 0.9) });
          else setDrill({ targetMs: null, targetFactor: +v });
        }}
      >
        <option value="1">my overall median</option>
        <option value="0.9">90% of median</option>
        <option value="0.8">80% of median</option>
        <option value="0.7">70% of median</option>
        <option value="abs">fixed (ms)…</option>
      </select>
      {d.targetMs !== null && (
        <label className="range-input">
          <input type="number" inputMode="numeric" step={50} value={d.targetMs} onChange={(e) => setDrill({ targetMs: Math.max(200, +e.target.value) })} />
          <span>ms</span>
        </label>
      )}
      {weak && <span className="muted">= {fmtMs(weak.targetMs)}</span>}
    </div>
  );

  if (kind === 'drill') {
    const top = weak ? weak.w.categories.filter((c) => isLeafCategory(c.key) && c.n >= 2).slice(0, 8) : [];
    return (
      <section className="panel">
        <h2>Adaptive drill</h2>
        <p className="muted">
          70% of problems target your weakest categories and slowest facts (weighted by recent median time and error rate, recent attempts count more);
          30% are normal Classic problems. Missed or slow facts come back after 3, 10 and 30 problems, then next session.
        </p>
        {common}
        {reviews && (
          <p className="muted small">
            Spaced repetition: {reviews.due} fact{reviews.due === 1 ? '' : 's'} due now, {reviews.total} tracked.
          </p>
        )}
        {weak && weak.n < 100 && <p className="warn">Only {weak.n} logged problems so far — play a few Classic runs first for better targeting.</p>}
        {top.length > 0 && (
          <table className="table compact">
            <thead>
              <tr>
                <th>Current weakest</th>
                <th className="num">median</th>
                <th className="num">weakness</th>
              </tr>
            </thead>
            <tbody>
              {top.map((c) => (
                <tr key={c.key}>
                  <td>{categoryLabel(c.key)}</td>
                  <td className="num">{fmtMs(c.medianMs)}</td>
                  <td className="num">{c.weakness.toFixed(2)}×</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button className="primary big" onClick={() => onStart(makeLaunch('drill', device, prefs, null))}>
          Start drill
        </button>
      </section>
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
    <section className="panel">
      <h2>Focus</h2>
      <p className="muted">Drill one area only. Missed or slow facts still come back via spaced repetition.</p>
      <div className="settings-row">
        {(
          [
            ['mul', '×'],
            ['div', '÷'],
            ['add', '+'],
            ['sub', '−'],
            ['facts', 'my 25 slowest facts'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={`chip ${op === k ? 'active' : ''}`} onClick={() => setOp(k)}>
            {l}
          </button>
        ))}
      </div>
      {(op === 'mul' || op === 'div') && (
        <>
          <div className="settings-row">
            <span>{op === 'mul' ? 'Small factor' : 'Divisor'}</span>
            {Array.from({ length: 11 }, (_, i) => i + 2).map((f) => (
              <button
                key={f}
                className={`chip ${factors.includes(f) ? 'active' : ''}`}
                onClick={() => setFactors(factors.includes(f) ? factors.filter((x) => x !== f) : [...factors, f])}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="settings-row">
            <span>{op === 'mul' ? 'Other factor' : 'Quotient'}</span>
            <label className="range-input">
              <input type="number" inputMode="numeric" value={bMin} onChange={(e) => setBMin(+e.target.value)} />
              <span>to</span>
              <input type="number" inputMode="numeric" value={bMax} onChange={(e) => setBMax(+e.target.value)} />
            </label>
            {[
              [2, 12],
              [13, 20],
              [21, 50],
              [51, 100],
              [2, 100],
            ].map(([lo, hi]) => (
              <button key={`${lo}-${hi}`} className="chip" onClick={() => (setBMin(lo), setBMax(hi))}>
                {lo}–{hi}
              </button>
            ))}
          </div>
        </>
      )}
      {(op === 'add' || op === 'sub') && (
        <div className="settings-row">
          <span>Must have</span>
          {feats.map((f) => (
            <label key={f.key} className="check">
              <input
                type="checkbox"
                checked={features.includes(f.key)}
                onChange={() => setFeatures(features.includes(f.key) ? features.filter((x) => x !== f.key) : [...features, f.key])}
              />{' '}
              {f.label}
            </label>
          ))}
        </div>
      )}
      {common}
      <p className="muted small">
        {describeFocus(spec)} — {poolSize} distinct problems.
      </p>
      <button className="primary big" disabled={poolSize === 0} onClick={() => onStart(spec)}>
        Start focus
      </button>
    </section>
  );
}
