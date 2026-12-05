import { DEMO_UNTIL_LAUNCH } from "../config";
import { createCoinbaseSource } from "./coinbase";
import { createDemoSources } from "./demo";
import type { DataSources } from "./types";

/**
 * Production data.
 *
 * - price:       live BTC/USD (Coinbase). Always real.
 * - predictions: real source once the submissions backend exists.
 * - rounds:      real source once $BOTTOM trades (prize pool) and a round settles.
 *
 * Until then, DEMO_UNTIL_LAUNCH fills those sections with labelled demo data
 * (submissions stay closed). Set it to false to show empty states instead,
 * or replace the demo sources with real ones at launch.
 */
export function createLiveSources(): DataSources {
  const price = createCoinbaseSource();
  if (DEMO_UNTIL_LAUNCH) {
    const demo = createDemoSources(price);
    return { price, predictions: demo.predictions, rounds: demo.rounds, demo: true };
  }
  return { price, predictions: null, rounds: null };
}
