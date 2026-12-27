import type { DeviceType, GameSettings } from '../core/types';
import { CLASSIC_SETTINGS, cloneSettings, sanitizeSettings } from '../core/settings';
import { detectDevice } from '../core/device';

export type DevicePref = 'auto' | DeviceType;

export interface DrillPrefs {
  durationSec: number;
  /** Graduation target as a fraction of the overall median (1 = median, 0.8 = 20% faster). */
  targetFactor: number;
  /** Absolute target in ms; when set, overrides targetFactor. */
  targetMs: number | null;
}

export interface Prefs {
  custom: GameSettings;
  device: DevicePref;
  /** With device 'mobile': use the phone's own numeric keyboard instead of the built-in keypad. */
  phoneKeyboard?: boolean;
  drill: DrillPrefs;
}

const KEY = 'zt.prefs.v1';

const DEFAULTS: Prefs = {
  custom: cloneSettings(CLASSIC_SETTINGS),
  device: 'auto',
  drill: { durationSec: 300, targetFactor: 1, targetMs: null },
};

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const p = JSON.parse(raw) as Partial<Prefs>;
    return {
      custom: sanitizeSettings({ ...DEFAULTS.custom, ...(p.custom ?? {}) }),
      device: p.device ?? 'auto',
      phoneKeyboard: p.phoneKeyboard === true && p.device === 'mobile',
      drill: { ...DEFAULTS.drill, ...(p.drill ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function savePrefs(p: Prefs): void {
  localStorage.setItem(KEY, JSON.stringify(p));
}

const KBD = 'zt.keyboardSeen';

/** A physical keyboard was used while the on-screen keypad was showing: prefer the keyboard layout from now on. */
export function rememberKeyboard(): void {
  try {
    localStorage.setItem(KBD, '1');
  } catch {
    /* private mode */
  }
}
export function forgetKeyboard(): void {
  localStorage.removeItem(KBD);
}

export function resolveDevice(pref: DevicePref): DeviceType {
  if (pref !== 'auto') return pref;
  return localStorage.getItem(KBD) ? 'desktop' : detectDevice();
}
