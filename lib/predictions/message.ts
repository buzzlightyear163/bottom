import { fmtPrice } from "../format";
import type { RoundInfo } from "../rounds";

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
  round: RoundInfo;
  price: number;
  wallet: string;
  nonce: string;
  issuedAt: number;
}): string {
  const what = round.kind === "daily" ? "Daily close call (00:00 UTC)" : "Weekly low call";
  return [
    `BOTTOM · ${round.kind === "daily" ? "Daily" : "Weekly"} round ${round.label} (${round.id})`,
    `${what}: ${fmtPrice(price)} USD`,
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
