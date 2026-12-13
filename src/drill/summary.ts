import { categoryLabel, isLeafCategory, tagProblem } from '../core/categories';
import type { Attempt } from '../core/types';
import { median } from '../analytics/stats';
import type { WeaknessResult } from '../analytics/weakness';

export interface SummaryRow {
  key: string;
  label: string;
  n: number;
  beforeMs: number;
  nowMs: number;
  /** negative = faster */
  changePct: number;
}

export interface DrillSummary {
  problems: number;
  correct: number;
  medianMs: number;
  errorRate: number;
  reviews: number;
  improved: SummaryRow[];
  stillSlow: SummaryRow[];
  graduated: string[];
  targetMs: number;
}

/**
 * Compare this drill's per-category medians against the pre-drill estimates.
 * improved: ≥5% faster than before. stillSlow: drill median above the graduation target.
 */
export function summarizeDrill(attempts: readonly Attempt[], before: WeaknessResult, after: WeaknessResult): DrillSummary {
  const by = new Map<string, number[]>();
  let errors = 0;
  const times: number[] = [];
  for (const a of attempts) {
    if (a.wrongPrefixEvents > 0) errors++;
    if (!a.finished || a.timeToCorrectMs === null) continue;
    times.push(a.timeToCorrectMs);
    for (const t of tagProblem(a)) {
      if (!isLeafCategory(t)) continue;
      let arr = by.get(t);
      if (!arr) by.set(t, (arr = []));
      arr.push(a.timeToCorrectMs);
    }
  }
  const rows: SummaryRow[] = [];
  for (const [key, ts] of by) {
    if (ts.length < 3) continue;
    const prev = before.byKey.get(key);
    const beforeMs = prev ? prev.estMs : before.globalMedianMs;
    const nowMs = median(ts);
    if (!Number.isFinite(beforeMs)) continue;
    rows.push({ key, label: categoryLabel(key), n: ts.length, beforeMs, nowMs, changePct: (nowMs / beforeMs - 1) * 100 });
  }
  const target = after.targetMs;
  const graduated = [...after.byKey.values()]
    .filter((e) => e.kind === 'category' && isLeafCategory(e.key) && e.graduated && !before.byKey.get(e.key)?.graduated)
    .map((e) => categoryLabel(e.key));
  return {
    problems: attempts.length,
    correct: attempts.filter((a) => a.finished).length,
    medianMs: median(times),
    errorRate: attempts.length ? errors / attempts.length : 0,
    reviews: attempts.filter((a) => a.isReview).length,
    improved: rows.filter((r) => r.changePct <= -5).sort((a, b) => a.changePct - b.changePct).slice(0, 8),
    stillSlow: rows.filter((r) => r.nowMs > target).sort((a, b) => b.nowMs - a.nowMs).slice(0, 8),
    graduated,
    targetMs: target,
  };
}
