import type { Prediction } from "../predictions/types";
import type { RoundKind, RoundRef } from "../rounds";

/** One point of the plotted BTC line. */
export type PricePoint = { t: number; p: number };

/** OHLC candle; `t` is the candle's open time (ms, UTC). */
export type Candle = { t: number; o: number; h: number; l: number; c: number };

/**
 * A price update. `lo`/`hi` carry the extremes printed since the previous
 * update, so a throttled feed never misses a new low.
 */
export type PriceTick = { t: number; p: number; lo?: number; hi?: number };

export type FeedStatus = "live" | "reconnecting";

/** "week": hourly candles Monday 00:00 UTC → now. "day": 5-minute candles 00:00 UTC → now. offset 1 = the previous one. */
export type CandleRange = "week" | "day";

/** BTC/USD market data. Production: lib/data/coinbase.ts. */
export interface PriceSource {
  readonly name: string;
  loadCandles(range: CandleRange, offset?: 0 | 1): Promise<{ interval: number; candles: Candle[] }>;
  subscribe(onTick: (tick: PriceTick) => void, onStatus?: (status: FeedStatus) => void): () => void;
}

export type SubmitInput = {
  round: RoundRef;
  price: number;
  wallet: string;
  message: string;
  signature: string;
};

/** Signed predictions per round. */
export interface PredictionSource {
  load(round: RoundRef): Promise<Prediction[]>;
  subscribe(round: RoundRef, onPrediction: (p: Prediction) => void): () => void;
  submit(input: SubmitInput): Promise<Prediction>;
}

export type SettledRound = {
  kind: RoundKind;
  label: string;
  start: number;
  settle: number;
  /** The week's low, or the day's 00:00 UTC close. */
  actual: number;
  winningPrediction: number;
  winner: string;
  winnerSignedAt: number;
  entries: number;
  paidSol: number;
  payoutTx: string;
  explorerUrl: string;
};

/** Prize pots (creator fees, split per POT_SPLIT) and settled rounds. */
export interface RoundSource {
  subscribePool(round: RoundRef, onPool: (sol: number) => void): () => void;
  loadPrevious(kind: RoundKind): Promise<SettledRound | null>;
}

/**
 * Everything the UI reads. `null` means "not live yet": the interface shows a
 * designed empty state instead of numbers.
 */
export type DataSources = {
  price: PriceSource;
  predictions: PredictionSource | null;
  rounds: RoundSource | null;
  /** Predictions / pots / past rounds are simulated (labelled in the UI, submissions closed). */
  demo?: boolean;
};
