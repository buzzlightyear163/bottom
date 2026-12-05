import type { Prediction, RankedPrediction } from "./types";

/** Index of the first element ≥ x in an ascending array. */
export function lowerBound(sorted: number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Count of values strictly below x. */
export const countBelow = (sorted: number[], x: number) => lowerBound(sorted, x);

/** Count of values in [lo, hi). */
export const countInRange = (sorted: number[], lo: number, hi: number) => lowerBound(sorted, hi) - lowerBound(sorted, lo);

export function median(sorted: number[]): number {
  const n = sorted.length;
  if (!n) return NaN;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

export function mean(values: number[]): number {
  if (!values.length) return NaN;
  let s = 0;
  for (const v of values) s += v;
  return s / values.length;
}

export type Bin = { lo: number; hi: number; count: number };

export function histogram(sorted: number[], min: number, max: number, step: number) {
  const bins: Bin[] = [];
  for (let lo = min; lo < max - step / 2; lo += step) bins.push({ lo, hi: lo + step, count: countInRange(sorted, lo, lo + step) });
  let peak = -1;
  let top = 0;
  bins.forEach((b, i) => {
    if (b.count > top) {
      top = b.count;
      peak = i;
    }
  });
  return {
    bins,
    below: countBelow(sorted, min),
    above: sorted.length - countBelow(sorted, max),
    max: Math.max(1, top),
    peak,
  };
}

/** The densest window of `width` USD, stepping on `step` levels. */
export function crowdedRange(sorted: number[], width: number, step: number) {
  if (!sorted.length) return { lo: NaN, hi: NaN, count: 0, share: 0 };
  const from = Math.floor(sorted[0] / step) * step;
  const to = sorted[sorted.length - 1];
  let best = { lo: from, hi: from + width, count: 0 };
  for (let lo = from; lo <= to; lo += step) {
    const count = countInRange(sorted, lo, lo + width);
    if (count > best.count) best = { lo, hi: lo + width, count };
  }
  return { ...best, share: best.count / sorted.length };
}

/** Share of predictions strictly below `value` (0–1). */
export function shareBelow(sorted: number[], value: number): number {
  return sorted.length ? countBelow(sorted, value) / sorted.length : 0;
}

/**
 * Ranks every prediction by absolute distance to the current weekly low.
 * Ties go to the earliest signed timestamp.
 */
export function rankByDistance(predictions: Prediction[], low: number): RankedPrediction[] {
  return predictions
    .map((p) => ({ ...p, distance: Math.abs(p.price - low), rank: 0 }))
    .sort((a, b) => a.distance - b.distance || a.submittedAt - b.submittedAt)
    .map((p, i) => ({ ...p, rank: i + 1 }));
}
