/**
 * Diverging heatmap scale centred on the player's median, computed in OKLCH so steps are perceptually even.
 * Faster → the --up hue (verdigris), slower → the --down hue (vermilion), through a warm graphite neutral.
 * Lightness rises with distance from the median, so the scale also reads in greyscale; after red-green
 * colour-vision simulation verdigris reads blue-grey and vermilion reads olive, so the two ends stay apart.
 */
export const CLAMP = 1.67;

type LCH = [number, number, number];
const MID: LCH = [0.36, 0.008, 95];
const FAST: LCH = [0.78, 0.11, 188];
const SLOW: LCH = [0.74, 0.15, 38];
export const HUES = { fast: FAST[2], slow: SLOW[2] };

export function oklchToRgb(L: number, C: number, hDeg: number): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return lin.map((x) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255);
  }) as [number, number, number];
}

/** −1 (much faster) … 0 (at median) … +1 (much slower), log-symmetric, clamped at CLAMP×. */
export function position(ms: number, centre: number): number {
  if (!Number.isFinite(ms) || !Number.isFinite(centre) || centre <= 0) return NaN;
  return Math.max(-1, Math.min(1, Math.log(ms / centre) / Math.log(CLAMP)));
}

export function lchAt(t: number): LCH {
  const end = t < 0 ? FAST : SLOW;
  const k = Math.abs(t);
  return [MID[0] + (end[0] - MID[0]) * k, MID[1] + (end[1] - MID[1]) * k, k === 0 ? MID[2] : end[2]];
}

const lum = (c: readonly number[]) => {
  const v = c.map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const DARK_INK = lum(oklchToRgb(0.07, 0.006, 95));
const LIGHT_INK = lum(oklchToRgb(0.91, 0, 0));

/** Cell fill plus whichever ink (--bg or --text) contrasts more with it. */
export function heatColor(ms: number, centre: number): { bg: string; ink: 'dark' | 'light'; contrast: number } | null {
  const t = position(ms, centre);
  if (!Number.isFinite(t)) return null;
  const rgb = oklchToRgb(...lchAt(t));
  const y = lum(rgb);
  const dark = (y + 0.05) / (DARK_INK + 0.05);
  const light = (LIGHT_INK + 0.05) / (y + 0.05);
  return { bg: `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`, ink: dark >= light ? 'dark' : 'light', contrast: Math.max(dark, light) };
}

export function legendStops(n = 9): string[] {
  return Array.from({ length: n }, (_, i) => {
    const [r, g, b] = oklchToRgb(...lchAt(-1 + (2 * i) / (n - 1)));
    return `rgb(${r} ${g} ${b})`;
  });
}
