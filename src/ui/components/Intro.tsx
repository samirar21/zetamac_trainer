import { RhythmDial } from '../charts/RhythmDial';
import { Heatmap } from '../charts/Heatmap';
import type { RunSummary } from '../../analytics/runSummary';
import '../kit/pages.css';

/** Below-the-fold explainer for first-time visitors. Every figure here is labelled sample data. */
const TICKS: number[] = [1.84,3.16,4.33,5.39,7.42,8.64,9.4,11.31,12.88,13.78,14.91,16.4,17.47,18.89,20.26,21.55,24.51,27.01,27.89,28.86,30.26,31.96,33.04,34.06,35.01,35.94,37.18,38.61,41.17,44.81,46.13,46.99,47.88,48.73,49.88,51.27,52.18,53.31,54.13,55.13,56.54,58.05,59.05,60.23,62.24,63.89,64.94,66.6,68,69.34,70.24,71.18,72.55,74.33,75.44,76.45,77.67,78.77,80.11,82.67,83.67,84.84,86.11,87.9,88.81,92.57,93.42,94.64,95.95,97.31,98.2,99.28,100.69,102.4,103.19,104.11,105.02,105.8,106.84,108.23,109.73,110.99,112.62,113.87,115.2,117.36,118.52];
const SAMPLE: RunSummary = (() => {
  const gaps = TICKS.map((t, i) => ({ start: i ? TICKS[i - 1] : 0, end: t, problem: '' }));
  return {
    correctTimes: TICKS,
    stalls: gaps.filter((g) => g.end - g.start > 2.5),
    stallThreshold: 2.5,
    elapsedSec: 120,
    ops: { add: { n: 27, medianMs: 1010 }, sub: { n: 24, medianMs: 1140 }, mul: { n: 19, medianMs: 1360 }, div: { n: 17, medianMs: 1710 } },
    slowest: [],
  };
})();
const MED = [
  [1280, 1540, 1770, 1560],
  [2520, 3700, 4080, 3470],
  [2810, 3900, 3360, 3610],
  [1170, 1430, 1700, 1680],
];

export default function Intro() {
  return (
    <section className="intro-how" aria-labelledby="how-title">
      <h2 id="how-title" className="h1 intro-how-title">How it makes you faster</h2>
      <div className="intro-cols">
        <figure className="intro-col">
          <div className="intro-fig intro-fig-dial">
            <RhythmDial summary={SAMPLE} durationSec={120} />
          </div>
          <figcaption>
            <p className="h2">A debrief after every run</p>
            <p className="t2">Your score against your average and best, the rhythm of the run with every stall marked, and your slowest problems.</p>
            <p className="micro t3">Sample data</p>
          </figcaption>
        </figure>
        <figure className="intro-col">
          <div className="intro-fig">
            <Heatmap
              rows={['×6', '×7', '×8', '×9']}
              cols={['2–12', '13–20', '21–50', '51–100']}
              cells={MED.map((r) => r.map((m) => ({ median: m, n: 12 })))}
              centreMs={1550}
              showValues
              corner="other factor"
              label="Sample multiplication map"
              describe={(r, c) => `${r + 6} × ${['2–12', '13–20', '21–50', '51–100'][c]}`}
            />
          </div>
          <figcaption>
            <p className="h2">Every fact, timed</p>
            <p className="t2">Each problem is logged to the millisecond, so the maps show exactly which tables are slow. Amber is slower than your median, blue is faster.</p>
            <p className="micro t3">Sample data</p>
          </figcaption>
        </figure>
        <figure className="intro-col">
          <div className="intro-fig intro-verdict">
            <p className="lead">
              ÷7 and ÷8 with answers 51–100 cost you about <b className="num down">2.4 points</b> a run.
            </p>
          </div>
          <figcaption>
            <p className="h2">Drills that aim themselves</p>
            <p className="t2">The trainer names what costs you the most points and builds a drill around it. Slow facts come back until they’re fast.</p>
            <p className="micro t3">Sample data</p>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
