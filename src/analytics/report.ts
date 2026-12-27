import { categoryLabel, isLeafCategory } from '../core/categories';
import type { Attempt, DeviceType, Session } from '../core/types';
import { OPS, OP_SYMBOL } from '../core/types';
import { bucketHeatmap, categoryStats, opBreakdown, projectScore, scoreTrend, slowestFacts } from './dashboard';
import { B_BUCKETS } from '../core/categories';
import { slowTypes } from './slowest';
import { MIN_ANSWERS } from './stats';

const s1 = (ms: number) => (Number.isFinite(ms) ? (ms / 1000).toFixed(2) : '—');
const pct = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : '—');
const pad = (s: string | number, n: number) => String(s).padEnd(n);
const lpad = (s: string | number, n: number) => String(s).padStart(n);

/**
 * Compact plain-text summary (< ~400 lines) to paste into an AI assistant for a training plan.
 */
export function buildReport(attempts: readonly Attempt[], sessions: readonly Session[], device?: DeviceType): string {
  const L: string[] = [];
  const now = new Date();
  const recent = attempts.slice(-3000);
  L.push('ZETAMAC TRAINER REPORT');
  L.push(`Generated: ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  L.push(`Device filter: ${device ?? 'all'} | attempts analysed: ${recent.length} (most recent) | total logged: ${attempts.length}`);
  L.push('Classic = Zetamac defaults: +/− 2–100, ×/÷ 2–12 × 2–100, 120 s. Times are seconds per problem (shown → correct).');
  L.push('');

  // Score trend
  const devices: (DeviceType | undefined)[] = device ? [device] : ['desktop', 'mobile'];
  L.push('== CLASSIC SCORE TREND ==');
  for (const d of devices) {
    const t = scoreTrend(sessions, d);
    if (!t.length) continue;
    const last = t[t.length - 1];
    const first10 = t.slice(0, 10);
    const avgFirst = first10.reduce((a, p) => a + p.score, 0) / first10.length;
    L.push(`[${d}] runs: ${t.length} | PB: ${last.best} | last-10 avg: ${last.avg10.toFixed(1)} | first-10 avg: ${avgFirst.toFixed(1)}`);
    const tail = t.slice(-30);
    L.push(`  last ${tail.length} scores (oldest→newest): ${tail.map((p) => p.score).join(' ')}`);
    // weekly averages
    const weeks = new Map<string, number[]>();
    for (const p of t) {
      const d0 = new Date(p.t);
      const monday = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - ((d0.getDay() + 6) % 7));
      const k = monday.toISOString().slice(0, 10);
      (weeks.get(k) ?? weeks.set(k, []).get(k)!).push(p.score);
    }
    const wk = [...weeks].slice(-12);
    L.push(`  weekly avg (week of, avg, runs): ${wk.map(([k, v]) => `${k.slice(5)}:${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}(${v.length})`).join('  ')}`);
  }
  L.push('');

  // Ops
  const ob = opBreakdown(recent);
  L.push('== OPERATION STATS ==');
  L.push(`${pad('op', 5)}${lpad('n', 6)}${lpad('median', 8)}${lpad('p90', 7)}${lpad('mean', 7)}${lpad('err%', 7)}${lpad('hesit', 7)}${lpad('exec', 7)}`);
  for (const op of [...OPS, 'all'] as const) {
    const s = ob[op];
    const label = op === 'all' ? 'all' : OP_SYMBOL[op];
    L.push(`${pad(label, 5)}${lpad(s.n, 6)}${lpad(s1(s.median), 8)}${lpad(s1(s.p90), 7)}${lpad(s1(s.mean), 7)}${lpad(pct(s.errorRate), 7)}${lpad(s1(s.hesitationMedian), 7)}${lpad(s1(s.executionMedian), 7)}`);
  }
  L.push('(hesit = median time to first keystroke; exec = median time from first key to correct; err% = problems with a wrong-prefix keystroke)');
  L.push('');

  // Projection
  const proj = projectScore(recent);
  if (proj) {
    L.push('== PROJECTED CLASSIC SCORE ==');
    L.push(`Projected: ${proj.projectedScore.toFixed(1)} (mean ${s1(proj.meanMsPerProblem)} s/problem; overall median ${s1(proj.overallMedianMs)} s)`);
    L.push('Points left on the table (if category median dropped to overall median):');
    for (const o of proj.opportunities.filter((x) => isLeafCategory(x.key)).slice(0, 15)) {
      L.push(`  +${o.points.toFixed(2)}  ${pad(categoryLabel(o.key), 40)} median ${s1(o.medianMs)}  share ${(o.share * 100).toFixed(1)}%  n=${o.n}`);
    }
    L.push('');
  }

  // Slowest types
  const slow = slowTypes(recent);
  L.push(`== SLOWEST TYPES (median time, at least ${MIN_ANSWERS} correct answers, slower than your overall median of ${s1(slow.overallMs)} s) ==`);
  for (const c of slow.types.slice(0, 20)) {
    L.push(`  ${(c.medianMs / slow.overallMs).toFixed(2)}x  ${pad(categoryLabel(c.key), 40)} median ${s1(c.medianMs)}  n=${c.n}`);
  }
  L.push('');

  // Add/sub categories
  L.push('== ADDITION / SUBTRACTION CATEGORIES ==');
  for (const r of categoryStats(recent).filter((r) => /^(add|sub):/.test(r.key)).sort((a, b) => a.key.localeCompare(b.key))) {
    L.push(`  ${pad(categoryLabel(r.key), 36)} n=${lpad(r.n, 5)}  median ${s1(r.median)}  p90 ${s1(r.p90)}  err ${pct(r.errorRate)}`);
  }
  L.push('');

  // Heatmaps (bucketed)
  for (const op of ['mul', 'div'] as const) {
    const grid = bucketHeatmap(recent, op);
    L.push(`== ${op === 'mul' ? 'MULTIPLICATION (row = small factor, col = other factor)' : 'DIVISION (row = divisor, col = quotient)'}: median s (n) ==`);
    L.push(`${pad('', 5)}${B_BUCKETS.map((b) => lpad(b.key, 13)).join('')}`);
    grid.forEach((row, i) => {
      L.push(`${pad((op === 'mul' ? '×' : '÷') + (i + 2), 5)}${row.map((c) => lpad(c.n ? `${s1(c.median)} (${c.n})` : '—', 13)).join('')}`);
    });
    L.push('');
  }

  // Slowest facts
  L.push('== SLOWEST 25 FACTS (seen ≥ 2×, by average time) ==');
  for (const f of slowestFacts(recent, 2, 25)) {
    L.push(`  ${pad(f.key, 10)} avg ${s1(f.avgMs)}  median ${s1(f.medianMs)}  seen ${f.seen}  errors ${f.errors}`);
  }
  L.push('');

  // Hesitation summary
  L.push('== HESITATION VS EXECUTION ==');
  const all = ob.all;
  const hesShare = all.hesitationMedian / (all.hesitationMedian + all.executionMedian);
  L.push(`Median hesitation ${s1(all.hesitationMedian)} s, execution ${s1(all.executionMedian)} s → ${pct(hesShare)} of a typical solve is before the first keystroke.`);
  L.push('High hesitation share = slow to compute/recall; high execution share = slow typing or computing digit-by-digit while typing.');
  return L.join('\n');
}
