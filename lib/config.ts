/**
 * Static product configuration. No market data lives here: prices come from
 * the live feed, predictions / prize pool / settled rounds from their sources
 * (see lib/data/live.ts).
 */

export const BRAND = {
  name: "BOTTOM",
  ticker: "$BOTTOM",
  tagline: "Call the bottom. Get paid.",
} as const;

export const ROUND_CONFIG = {
  /** First live round. */
  number: 1,
  asset: "BTC",
  quote: "USD",
  /** Window: Monday 00:00 UTC → Sunday 23:59 UTC (see lib/round.ts). */
  closeLabel: "Sun 23:59 UTC",
} as const;

/** Daily round: "Where does BTC close today?" Calls lock at this hour (UTC); it settles on the 00:00 UTC close. */
export const DAILY_LOCK_HOUR_UTC = 18;

/** How creator fees are split between the rounds. */
export const POT_SPLIT = { daily: 0.2, weekly: 0.8 } as const;

/** Thresholds used by the consensus insights (relative, so they hold at any BTC price). */
export const CONSENSUS = {
  /** "another 10%+ move lower" — measured from spot. */
  deepMove: 0.1,
  /** "within ±1% of the current low" */
  nearLow: 0.01,
  /** Bearish tail starts ~23% under the current low, rounded to a clean level. */
  tailFactor: 0.77,
  /** Width of the "most crowded range" window, as a share of the current low. */
  crowdedFactor: 0.045,
  /** Below this many calls the consensus is shown as forming, not as numbers. */
  minCalls: 10,
} as const;

/**
 * Until launch, fill the calls, prize pool and past-round sections with
 * clearly labelled demo data built around the real BTC price.
 * Set to false (and plug in real sources in lib/data/live.ts) at launch.
 */
export const DEMO_UNTIL_LAUNCH = true;

/** Fill these in at launch. Empty strings hide the link. */
export const LINKS = {
  x: "",
  contract: "",
  dexscreener: "",
  pumpfun: "",
} as const;
