import type { DeviceType } from './types';

/** Touch-first devices without a fine pointer are treated as "mobile" (on-screen number pad). */
export function detectDevice(): DeviceType {
  if (typeof window === 'undefined' || !window.matchMedia) return 'desktop';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const fine = window.matchMedia('(any-pointer: fine)').matches;
  return coarse && !fine ? 'mobile' : 'desktop';
}
