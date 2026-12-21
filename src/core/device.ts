import type { DeviceType } from './types';

/**
 * Keyboard layout whenever the device has any fine pointer or any hover-capable pointer (laptops, including
 * touchscreen ones, and tablets with a trackpad). Only touch-only devices get the on-screen keypad.
 * The keypad layout also switches to keyboard for future runs once a physical digit key is used (prefs.ts).
 */
export function detectDevice(): DeviceType {
  if (typeof window === 'undefined' || !window.matchMedia) return 'desktop';
  const mq = (q: string) => window.matchMedia(q).matches;
  if (mq('(any-pointer: fine)') || mq('(any-hover: hover)')) return 'desktop';
  return mq('(pointer: coarse)') ? 'mobile' : 'desktop';
}
