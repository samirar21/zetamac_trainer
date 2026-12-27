import { CLASSIC_SETTINGS, cloneSettings } from '../core/settings';
import type { DeviceType, Mode } from '../core/types';
import type { Attempt } from '../core/types';
import { computeWeakness, type WeaknessResult } from '../analytics/weakness';
import { slowTypes, type SlowType } from '../analytics/slowest';
import { recentAttempts } from '../logging/repo';
import { buildDrillPlan, DrillSource, poolSampler, weaknessSampler } from './drillSource';
import { focusLabel, focusPool, poolFactKeys, type FocusSpec } from './focus';
import { loadDueReviews } from './reviewStore';
import type { DrillPrefs } from '../ui/prefs';

/** Problems looked at. The same as Progress shows by default, so both name the same types. */
export const HISTORY_WINDOW = 2000;

/** Recent problems on this device, or on every device until this one has enough to rank. */
export async function loadHistory(device: DeviceType): Promise<Attempt[]> {
  const all = await recentAttempts(HISTORY_WINDOW * 2);
  const mine = all.filter((a) => a.device === device);
  const recent = mine.slice(-HISTORY_WINDOW);
  return slowTypes(recent).types.length ? recent : all.slice(-HISTORY_WINDOW);
}

export function resolveTarget(history: Attempt[], prefs: DrillPrefs): { overallMs: number; types: SlowType[]; targetMs: number } {
  const slow = slowTypes(history);
  const median = Number.isFinite(slow.overallMs) ? slow.overallMs : 3000;
  const targetMs = prefs.targetMs ?? Math.round(median * prefs.targetFactor);
  return { ...slow, targetMs };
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
  const slow = resolveTarget(history, prefs);
  const { targetMs } = slow;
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
    label = focusLabel(focus);
  } else {
    const plan = buildDrillPlan(slow, before);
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
