import type { Prediction } from "../predictions/types";

/** One point of the plotted BTC line. */
export type PricePoint = { t: number; p: number };

/** OHLC candle; `t` is the candle's open time (ms, UTC). */
export type Candle = { t: number; o: number; h: number; l: number; c: number };

/**
 * A price update. `lo`/`hi` carry the extremes printed since the previous
 * update, so a throttled feed never misses a new weekly low.
 */
export type PriceTick = { t: number; p: number; lo?: number; hi?: number };

export type FeedStatus = "live" | "reconnecting";

/** BTC/USD market data. Production: lib/data/coinbase.ts. */
export interface PriceSource {
  readonly name: string;
  /** Candle size of `loadHistory`, in ms. */
  readonly interval: number;
  /** Candles for the current round window (Monday 00:00 UTC → now). */
  loadHistory(start: number, end: number): Promise<Candle[]>;
  subscribe(onTick: (tick: PriceTick) => void, onStatus?: (status: FeedStatus) => void): () => void;
}

export type SubmitInput = {
  round: number;
  price: number;
  wallet: string;
  message: string;
  signature: string;
};

/** Signed predictions for a round. Not available until the backend is live. */
export interface PredictionSource {
  load(round: number): Promise<Prediction[]>;
  subscribe(round: number, onPrediction: (p: Prediction) => void): () => void;
  submit(input: SubmitInput): Promise<Prediction>;
}

export type SettledRound = {
  number: number;
  start: number;
  close: number;
  actualLow: number;
  winningPrediction: number;
  winner: string;
  winnerSignedAt: number;
  entries: number;
  feesPaidSol: number;
  payoutTx: string;
  explorerUrl: string;
};

/** Prize pool (creator fees) and settled rounds. Not available until the token is live. */
export interface RoundSource {
  subscribePool(round: number, onPool: (sol: number) => void): () => void;
  loadPrevious(round: number): Promise<SettledRound | null>;
}

/**
 * Everything the UI reads. `null` means "not live yet": the interface shows a
 * designed empty state instead of numbers.
 */
export type DataSources = {
  price: PriceSource;
  predictions: PredictionSource | null;
  rounds: RoundSource | null;
  /** Predictions / pool / past rounds are simulated (labelled in the UI, submissions closed). */
  demo?: boolean;
};
