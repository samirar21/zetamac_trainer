/**
 * The times-table scale: five steps from navy to orange (tokens --heat-1 … --heat-5), slower = brighter.
 * Steps are relative to the player's own median but rounded to 0.1s, the precision printed in the cells,
 * so the number in a cell always agrees with its colour and with the legend. Rules: DESIGN.md → Times table.
 */
const RATIOS = [0.8, 1.05, 1.4, 1.9];

/** Seconds at which steps 2 to 5 begin. */
export function heatLimits(centreMs: number): number[] {
  const out: number[] = [];
  for (const r of RATIOS) {
    const v = Math.round((centreMs * r) / 100) / 10;
    out.push(out.length ? Math.max(v, Math.round((out[out.length - 1] + 0.1) * 10) / 10) : Math.max(0.1, v));
  }
  return out;
}

export const printed = (ms: number) => (ms / 1000).toFixed(1);

/** 1 (fast) … 5 (slow). */
export function heatStep(ms: number, limits: readonly number[]): number {
  const s = Number(printed(ms));
  return 1 + limits.filter((l) => s >= l).length;
}
