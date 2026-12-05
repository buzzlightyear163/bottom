/**
 * Minimal wallet surface the app needs. Production adapters talk to the
 * browser-injected Solana providers (lib/wallet/injected.ts).
 */
export interface WalletAdapter {
  readonly id: string;
  readonly name: string;
  /** Whether the extension is installed in this browser. */
  readonly detected: boolean;
  readonly installUrl: string;
  connect(): Promise<{ publicKey: string }>;
  disconnect(): Promise<void>;
  /** Signs the UTF-8 message; returns a base58 ed25519 signature. */
  signMessage(message: string): Promise<string>;
}
