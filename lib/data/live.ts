import { createCoinbaseSource } from "./coinbase";
import type { DataSources } from "./types";

/**
 * Production data.
 *
 * - price:       live BTC/USD (Coinbase), genuine today.
 * - predictions: null until the submissions backend exists → empty states.
 * - rounds:      null until $BOTTOM trades (prize pool) and a round settles.
 *
 * Plug real implementations of PredictionSource / RoundSource in here and the
 * whole interface lights up; no component changes needed.
 */
export function createLiveSources(): DataSources {
  return {
    price: createCoinbaseSource(),
    predictions: null,
    rounds: null,
  };
}
