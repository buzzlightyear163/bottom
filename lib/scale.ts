import { CONSENSUS } from "./config";

/** 1, 2, 2.5, 5 × 10ⁿ — the step closest above `raw`. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * p;
}

export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[i];
}

/**
 * Y-range and heat bucket size for the price chart. Adapts to any BTC price:
 * shows the week's range plus ~30% below the current low, wider if the crowd
 * calls lower.
 */
export function chartDomain({ low, high, price, sorted }: { low: number; high: number; price: number; sorted: number[] }) {
  const top = Math.max(high, price);
  let bottom = low * 0.7;
  if (sorted.length >= CONSENSUS.minCalls) bottom = Math.min(bottom, quantile(sorted, 0.03));
  const bin = niceStep((top - bottom) / 44);
  const yMin = Math.floor(bottom / bin) * bin;
  const yMax = Math.ceil((top * 1.012) / bin) * bin;
  const major = niceStep((yMax - yMin) / 11);
  return { yMin, yMax, bin, major };
}

/** X-range, bucket size and thresholds for the consensus histogram. */
export function consensusDomain({ low, price, sorted }: { low: number; price: number; sorted: number[] }) {
  const has = sorted.length >= CONSENSUS.minCalls;
  const lo = Math.min(low * 0.58, has ? quantile(sorted, 0.005) : Infinity);
  const hi = Math.max(price * 1.02, has ? quantile(sorted, 0.995) : 0);
  const bin = niceStep((hi - lo) / 48);
  const min = Math.floor(lo / bin) * bin;
  const max = Math.ceil(hi / bin) * bin;
  const round = niceStep(low / 50);
  const tailBelow = Math.round((low * CONSENSUS.tailFactor) / round) * round;
  const crowdedWidth = Math.max(bin, Math.round(niceStep(low * CONSENSUS.crowdedFactor) / bin) * bin);
  return { min, max, bin, tailBelow, crowdedWidth, tick: niceStep((max - min) / 12) };
}

/** Y-range for the daily chart: today's range plus where the crowd calls the close. */
export function dailyChartDomain({ low, high, price, sorted }: { low: number; high: number; price: number; sorted: number[] }) {
  let top = Math.max(high, price) * 1.006;
  let bottom = Math.min(low, price) * 0.994;
  if (sorted.length >= CONSENSUS.minCalls) {
    top = Math.max(top, quantile(sorted, 0.97));
    bottom = Math.min(bottom, quantile(sorted, 0.03));
  }
  const bin = niceStep((top - bottom) / 44);
  const yMin = Math.floor(bottom / bin) * bin;
  const yMax = Math.ceil(top / bin) * bin;
  const major = niceStep((yMax - yMin) / 9);
  return { yMin, yMax, bin, major };
}

/** Histogram range for daily close calls. `tailBelow` is today's open (the red-day zone). */
export function dailyConsensusDomain({ open, price, sorted }: { open: number; price: number; sorted: number[] }) {
  const has = sorted.length >= CONSENSUS.minCalls;
  const lo = Math.min(price * 0.94, has ? quantile(sorted, 0.005) : Infinity);
  const hi = Math.max(price * 1.05, has ? quantile(sorted, 0.995) : 0);
  const bin = niceStep((hi - lo) / 48);
  const min = Math.floor(lo / bin) * bin;
  const max = Math.ceil(hi / bin) * bin;
  const crowdedWidth = Math.max(bin, Math.round(niceStep(price * 0.005) / bin) * bin);
  return { min, max, bin, tailBelow: open, crowdedWidth, tick: niceStep((max - min) / 10) };
}

export type ConsensusDomain = ReturnType<typeof consensusDomain>;
