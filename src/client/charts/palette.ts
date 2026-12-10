/**
 * Chart colours. Series hues come in a fixed order (validated for colour-vision deficiency
 * with the dataviz palette checker: adjacent CVD ΔE 26.6, normal-vision ΔE 35.2). Orange is
 * below 3:1 against white, so every chart that uses it also offers a table view.
 */
export const SERIES = {
  primary: '#257de0',
  secondary: '#f47230',
} as const;

export const CHROME = {
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  tick: '#666666',
  surface: '#ffffff',
} as const;

/** One-hue sequential ramp (blue), light → dark, for magnitudes such as the heatmap. */
export const SEQUENTIAL = [
  '#cce3fd',
  '#9dc8f7',
  '#6aabf1',
  '#338ced',
  '#2370cd',
  '#1757ac',
  '#0e3d7e',
] as const;

/** Steps from this index on are dark enough for white text. */
export const SEQUENTIAL_DARK_FROM = 4;

/**
 * Maps a value to a ramp step. Values are binned evenly between `min` and `max`; equal
 * bounds fall in the middle step.
 */
export function sequentialStep(value: number, min: number, max: number): number {
  if (max <= min) return Math.floor(SEQUENTIAL.length / 2);
  const t = (value - min) / (max - min);
  return Math.min(SEQUENTIAL.length - 1, Math.max(0, Math.floor(t * SEQUENTIAL.length)));
}

/**
 * Whole-number axis ticks from zero on a 1-2-5 step (0, 500, 1,000…), about `count`
 * intervals, ending at the first tick at or above `max`.
 */
export function niceTicks(max: number, count = 4): number[] {
  const rough = Math.max(1, max / count);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((c) => c >= rough) ?? 10 * magnitude;
  const ticks = [0];
  while ((ticks.at(-1) ?? 0) < max) ticks.push((ticks.at(-1) ?? 0) + step);
  return ticks.length > 1 ? ticks : [0, step];
}
