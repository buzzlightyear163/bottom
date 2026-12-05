import { fmtPrice } from "../format";
import { pad3 } from "../round";

/**
 * The exact text a wallet signs to submit a call. Human-readable on purpose:
 * users see what they sign, and anyone can re-verify the signature later.
 */
export function buildPredictionMessage({
  round,
  price,
  wallet,
  nonce,
  issuedAt,
}: {
  round: number;
  price: number;
  wallet: string;
  nonce: string;
  issuedAt: number;
}): string {
  return [
    `BOTTOM · Round ${pad3(round)}`,
    `Weekly low call: ${fmtPrice(price)} USD`,
    `Wallet: ${wallet}`,
    `Nonce: ${nonce}`,
    `Issued: ${new Date(issuedAt).toISOString()}`,
  ].join("\n");
}

export function randomNonce(): string {
  return Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0");
}
