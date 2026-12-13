import { CLASSIC_SETTINGS, cloneSettings } from '../core/settings';
import type { DeviceType, Mode } from '../core/types';
import type { Attempt } from '../core/types';
import { computeWeakness, type WeaknessResult } from '../analytics/weakness';
import { recentAttempts } from '../logging/repo';
import { buildDrillPlan, DrillSource, poolSampler, weaknessSampler } from './drillSource';
import { describeFocus, focusPool, poolFactKeys, type FocusSpec } from './focus';
import { loadDueReviews } from './reviewStore';
import type { DrillPrefs } from '../ui/prefs';

export const WEAKNESS_WINDOW = 3000;

/** Load recent history for weakness scoring, preferring this device's data once there is enough of it. */
export async function loadHistory(device: DeviceType): Promise<Attempt[]> {
  const all = await recentAttempts(WEAKNESS_WINDOW * 2);
  const mine = all.filter((a) => a.device === device);
  return (mine.length >= 200 ? mine : all).slice(-WEAKNESS_WINDOW);
}

export function resolveTarget(history: Attempt[], prefs: DrillPrefs): { base: WeaknessResult; targetMs: number } {
  const base = computeWeakness(history);
  const median = Number.isFinite(base.globalMedianMs) ? base.globalMedianMs : 3000;
  const targetMs = prefs.targetMs ?? Math.round(median * prefs.targetFactor);
  return { base, targetMs };
}

export interface PreparedDrill {
  mode: Mode;
  label: string;
  source: DrillSource;
  history: Attempt[];
  before: WeaknessResult;
  targetMs: number;
  durationSec: number;
}

export async function prepareDrill(device: DeviceType, prefs: DrillPrefs, focus: FocusSpec | null): Promise<PreparedDrill> {
  const history = await loadHistory(device);
  const { targetMs } = resolveTarget(history, prefs);
  const before = computeWeakness(history, { targetMs });
  const slowMs = Math.max(targetMs * 1.5, 1200);
  let source: DrillSource;
  let label: string;
  let reviews = await loadDueReviews();
  if (focus) {
    const pool = focusPool(focus);
    const keys = poolFactKeys(pool);
    reviews = reviews.filter((r) => keys.has(r.key));
    source = new DrillSource(poolSampler(pool), { weakShare: 1, factShare: 0, slowMs });
    label = `focus: ${describeFocus(focus)}`;
  } else {
    const plan = buildDrillPlan(before);
    source = new DrillSource(weaknessSampler(plan, 0.25), { weakShare: 0.7, factShare: 0.25, slowMs });
    label = 'drill';
  }
  source.queue.seed(reviews);
  return { mode: focus ? 'focus' : 'drill', label, source, history, before, targetMs, durationSec: prefs.durationSec };
}

export function drillSettings(durationSec: number) {
  const s = cloneSettings(CLASSIC_SETTINGS);
  s.durationSec = durationSec;
  return s;
}
