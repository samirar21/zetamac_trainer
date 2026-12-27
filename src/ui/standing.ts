import { categoryLabel, isLeafCategory } from '../core/categories';
import type { DeviceType } from '../core/types';
import { computeWeakness } from '../analytics/weakness';
import { subjectFor } from '../analytics/verdict';
import { loadHistory } from '../drill/launch';
import { classicScores } from '../logging/repo';

/** What a returning player sees on the first screen. */
export interface Standing {
  /** Best finished Classic score on this kind of device. */
  best: number | null;
  /** Weakest problem type by the same scoring the adaptive drill uses, or null if nothing stands out. */
  weakest: string | null;
  played: boolean;
}

export async function loadStanding(device: DeviceType): Promise<Standing> {
  const [scores, history] = await Promise.all([classicScores(device), loadHistory(device)]);
  const top = computeWeakness(history).categories.find((c) => isLeafCategory(c.key) && c.n >= 3 && c.weakness > 1.05);
  const name = top ? subjectFor([top.key], categoryLabel) : null;
  return {
    best: scores.length ? Math.max(...scores.map((s) => s.score)) : null,
    weakest: name && name[0].toLowerCase() + name.slice(1),
    played: scores.length > 0 || history.length > 0,
  };
}
