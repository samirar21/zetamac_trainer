import type { DeviceType, GameSettings, Session } from '../core/types';
import { sameRound } from '../core/settings';
import { slowName, slowTypes } from '../analytics/slowest';
import { focusLabel, type FocusSpec } from '../drill/focus';
import { loadHistory } from '../drill/launch';
import { focusPresetFor } from '../drill/preset';
import { roundSaved } from '../logging/logger';
import { allSessions } from '../logging/repo';

/** What the scoreboard shows a returning player. */
export interface Standing {
  /** Finished rounds on this kind of device. */
  finished: Session[];
  /** Top of the shared ranking, with the drill it starts, or null when nothing qualifies yet. */
  slowest: { name: string; drill: FocusSpec } | null;
  played: boolean;
}

export async function loadStanding(device: DeviceType): Promise<Standing> {
  await roundSaved();
  const [sessions, history] = await Promise.all([allSessions(), loadHistory(device)]);
  const top = slowTypes(history).types[0];
  const drill = top && focusPresetFor([top.key]);
  return {
    finished: sessions.filter((s) => !s.aborted && s.device === device),
    slowest: drill ? { name: slowName(top.key), drill } : null,
    played: sessions.length > 0 || history.length > 0,
  };
}

/** The round that Start would play. */
export type Upcoming = { mode: 'classic' } | { mode: 'custom'; settings: GameSettings } | { mode: 'drill'; durationSec: number } | { mode: 'focus'; durationSec: number; focus: FocusSpec };

/** Best score among rounds like the one coming up. A 5-minute drill never competes with a 1-minute one. */
export function bestOf(finished: readonly Session[], next: Upcoming): number | null {
  const like = finished.filter((s) => {
    if (s.mode !== next.mode) return false;
    if (next.mode === 'custom') return sameRound(s.settings, next.settings);
    if (next.mode === 'drill') return s.durationSec === next.durationSec;
    if (next.mode === 'focus') return s.durationSec === next.durationSec && s.label === focusLabel(next.focus);
    return true;
  });
  return like.length ? Math.max(...like.map((s) => s.score)) : null;
}
