export type Prediction = {
  id: string;
  /** Base58 Solana public key */
  wallet: string;
  /** Predicted weekly low, USD */
  price: number;
  /** Signed-at timestamp (ms, UTC) — also the tie-breaker */
  submittedAt: number;
  /** Base58 ed25519 signature over the prediction message */
  signature: string;
  /** True for the connected wallet's own call */
  you?: boolean;
};

export type RankedPrediction = Prediction & { distance: number; rank: number };
