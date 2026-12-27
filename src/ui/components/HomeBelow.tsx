import { useMemo } from 'react';
import type { TimesCell, TimesTable as Table } from '../../analytics/timesTable';
import { FACTORS, RANGES } from '../../analytics/timesTable';
import { drillFor, factName } from '../../drill/around';
import type { FocusSpec } from '../../drill/focus';
import { heatLimits } from '../charts/heatScale';
import { TimesTable } from '../charts/TimesTable';
import { ScoreScale } from './ScoreScale';

/** Example times for the 6, 7 and 8 rows. Labelled as an example on the page. */
const EXAMPLE: Record<number, number[]> = {
  6: [1.1, 1.2, 1.4, 1.2, 1.5, 2.3, 2.6, 1.9, 1.0, 1.4, 1.9],
  7: [1.2, 1.5, 1.9, 1.4, 2.3, 1.8, 3.4, 2.5, 1.0, 1.3, 2.7],
  8: [1.3, 1.6, 1.7, 1.4, 2.6, 3.4, 2.0, 2.9, 1.1, 1.4, 3.1],
};
const EXAMPLE_TABLE: Table = {
  facts: FACTORS.map((r) => FACTORS.map((_, i): TimesCell => (EXAMPLE[r] ? { avgMs: EXAMPLE[r][i] * 1000, n: 3 } : { avgMs: NaN, n: 0 }))),
  ranges: FACTORS.map(() => RANGES.map((): TimesCell => ({ avgMs: NaN, n: 0 }))),
};
const LIMITS = heatLimits(1580);

export function HomeBelow({ best, onDrill, onPlay }: { best: number | null; onDrill: (s: FocusSpec) => void; onPlay: () => void }) {
  // What a drill on 7 × 8 really asks: the same pool the game uses.
  const drill = useMemo(() => {
    const s = drillFor(['7×8']);
    const others = s.kind === 'facts' ? [...new Set(s.keys)].filter((k) => k !== '7×8') : [];
    return ['8×7', others[0], '7×8', others.find((k) => k === '7×9') ?? others[1]].map(factName);
  }, []);
  return (
    <div className="about">
      <section id="how" className="hook" tabIndex={-1} aria-labelledby="hook-h">
        <h2 id="hook-h" className="h1">
          <span>Most trainers give you random problems. </span>
          <span>This one finds the ones you're slow on and drills them.</span>
        </h2>
        <ul className="how">
          <li>
            <p className="lead">Every answer is timed from the moment the problem appears.</p>
            <p className="how-problem">
              7 × 8 <span className="quiet">=</span> 56 <span className="own">3.4s</span>
            </p>
          </li>
          <li>
            <p className="lead">Your slow problems stand out on a times table.</p>
            <div className="how-fig">
              <TimesTable table={EXAMPLE_TABLE} op="mul" limits={LIMITS} rows={[6, 7, 8]} onDrill={onDrill} label="Example times table" compact />
              <p className="note quiet">Example times. Select one to try its drill.</p>
            </div>
          </li>
          <li>
            <p className="lead">A drill brings them back, mixed with their neighbors, until you’re fast.</p>
            <p className="how-drill">
              {drill.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </p>
          </li>
        </ul>
      </section>

      <section aria-labelledby="scale-h">
        <h2 id="scale-h" className="h2">
          What a score means
        </h2>
        <ScoreScale best={best} />
        <p className="note quiet">Community benchmarks for 120 seconds on default Zetamac settings. Not official cutoffs.</p>
      </section>

      <section className="story" aria-labelledby="about-h">
        <h2 id="about-h" className="h2">
          About
        </h2>
        {/* The owner's words. Do not edit. */}
        <p>I kept seeing quant finance and computer research demons flex their 120+ Zetamac scores, and I had no idea what a Zetamac score even was.</p>
        <p>
          So I opened it, scored a 23 on my first go, and had to pull out a calculator for <span className="nowrap">56 × 12</span>. Turns out there are genuinely levels to this.
        </p>
        <p>Now I do 15 minutes as a brain warmup before I start homework, play the Krillion, or check my inbox. I built this version to find the problems I'm slow on and drill them until I'm not.</p>
        <button className="btn btn-main" onClick={onPlay}>
          Play
        </button>
      </section>
    </div>
  );
}
