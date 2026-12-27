import { Button } from '../kit/Button';
import { useMemo, useRef, type CSSProperties } from 'react';
import type { TimesCell, TimesTable as Table } from '../../analytics/timesTable';
import { FACTORS, RANGES } from '../../analytics/timesTable';
import { drillFor, factName } from '../../drill/around';
import type { FocusSpec } from '../../drill/focus';
import { heatLimits } from '../charts/heatScale';
import { TimesTable } from '../charts/TimesTable';
import { ScoreScale } from './ScoreScale';
import { Rise, Scene, Words } from './Words';
import { useInk, useTween } from '../motion';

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
      <Hook />

      <section id="how" className="how" tabIndex={-1} aria-labelledby="how-1">
        <p className="lead" id="how-1">
          Every answer is timed from the moment the problem appears.
        </p>
        <Scene id="how:timed" className="how-problem">
          {(playing) => <TimedAnswer playing={playing} />}
        </Scene>
      </section>

      <section className="how-table" aria-labelledby="how-2">
        <p className="lead" id="how-2">
          Your slow problems stand out on a times table.
        </p>
        <Scene id="how:table" className="how-print">
          {() => <TimesTable table={EXAMPLE_TABLE} op="mul" limits={LIMITS} rows={[6, 7, 8]} onDrill={onDrill} label="Example times table" compact />}
        </Scene>
        <p className="note quiet">Example times. Select one to try its drill.</p>
      </section>

      <section className="how" aria-labelledby="how-3">
        <p className="lead" id="how-3">
          A drill brings them back, mixed with their neighbors, until you’re fast.
        </p>
        <Scene id="how:drill" className="how-drill">
          {() =>
            drill.map((d, i) => (
              <span key={i} style={{ '--i': i } as CSSProperties}>
                {d}
              </span>
            ))
          }
        </Scene>
      </section>

      <section aria-labelledby="scale-h">
        <h2 id="scale-h" className="h2">
          <Rise id="scale" text="What a score means" />
        </h2>
        <ScoreScale best={best} />
        <p className="note quiet">Community benchmarks for 120 seconds on default Zetamac settings. Not official cutoffs.</p>
      </section>

      <section className="story" aria-labelledby="about-h">
        <div>
          <h2 id="about-h" className="h2">
            About
          </h2>
          <p className="story-first">
            <b>23</b>
            <span>my first score</span>
          </p>
        </div>
        <div className="story-text">
          {/* The owner's words. Do not edit. */}
          <p>I kept seeing quant finance and computer research demons flex their 120+ Zetamac scores, and I had no idea what a Zetamac score even was.</p>
          <p>So I opened it, scored a 23 on my first go, and had to pull out a calculator for <span className="nowrap">56 × 12</span>. Turns out there are genuinely levels to this.</p>
          <p>Now I do 15 minutes as a brain warmup before I start homework, play the Krillion, or check my inbox. I built this version to find the problems I'm slow on and drill them until I'm not.</p>
          <Button variant="primary" onClick={onPlay}>
            Play
          </Button>
        </div>
      </section>
    </div>
  );
}

/** The hook holds the screen while its words ink in with the scroll. */
function Hook() {
  const ref = useRef<HTMLElement>(null);
  useInk(ref);
  return (
    <section ref={ref} className="hook" aria-labelledby="hook-h">
      <div className="hook-pin">
        <h2 id="hook-h">
          <span>
            <Words text="Most trainers give you random problems." />{' '}
          </span>
          <span className="hook-turn">
            <Words text="This one finds the ones you're slow on and drills them." />
          </span>
        </h2>
      </div>
    </section>
  );
}

/** 7 × 8 answered in front of you: the clock runs, the digits land, the time stays in orange. */
function TimedAnswer({ playing }: { playing: boolean }) {
  const time = useRef<HTMLSpanElement>(null);
  useTween(playing, 1500, 250, (t) => {
    if (time.current) time.current.textContent = `${(3.4 * t).toFixed(1)}s`;
  });
  return (
    <>
      7 × 8 <span className="quiet">=</span> <i className="key-5">5</i>
      <i className="key-6">6</i>{' '}
      <span ref={time} className="own">
        3.4s
      </span>
    </>
  );
}
