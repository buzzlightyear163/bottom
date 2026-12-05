import { encodeBase58 } from "./base58";
import type { WalletAdapter } from "./types";

type PublicKeyLike = { toBase58(): string; toString(): string };
type InjectedProvider = {
  publicKey?: PublicKeyLike | null;
  connect(): Promise<{ publicKey?: PublicKeyLike } | boolean | void>;
  disconnect(): Promise<void>;
  signMessage(message: Uint8Array, display?: "utf8"): Promise<{ signature: Uint8Array } | Uint8Array>;
};

type Win = Window & {
  phantom?: { solana?: InjectedProvider & { isPhantom?: boolean } };
  solana?: InjectedProvider & { isPhantom?: boolean };
  solflare?: InjectedProvider & { isSolflare?: boolean };
  backpack?: InjectedProvider & { isBackpack?: boolean };
};

const lookup: Record<string, () => InjectedProvider | undefined> = {
  phantom: () => {
    const w = window as Win;
    return w.phantom?.solana?.isPhantom ? w.phantom.solana : w.solana?.isPhantom ? w.solana : undefined;
  },
  solflare: () => {
    const w = window as Win;
    return w.solflare?.isSolflare ? w.solflare : undefined;
  },
  backpack: () => {
    const w = window as Win;
    return w.backpack?.isBackpack ? w.backpack : undefined;
  },
};

function injected(id: string, name: string, installUrl: string): WalletAdapter {
  const provider = () => (typeof window === "undefined" ? undefined : lookup[id]());
  return {
    id,
    name,
    installUrl,
    get detected() {
      return !!provider();
    },
    async connect() {
      const p = provider();
      if (!p) throw new Error(`${name} is not installed`);
      const res = await p.connect();
      const key = (typeof res === "object" && res?.publicKey) || p.publicKey;
      if (!key) throw new Error("No public key returned");
      return { publicKey: key.toBase58?.() ?? key.toString() };
    },
    async disconnect() {
      await provider()?.disconnect();
    },
    async signMessage(message) {
      const p = provider();
      if (!p) throw new Error(`${name} is not installed`);
      const res = await p.signMessage(new TextEncoder().encode(message), "utf8");
      const sig = res instanceof Uint8Array ? res : res.signature;
      return encodeBase58(sig);
    },
  };
}

export const INJECTED_WALLETS: WalletAdapter[] = [
  injected("phantom", "Phantom", "https://phantom.com/download"),
  injected("solflare", "Solflare", "https://solflare.com/download"),
  injected("backpack", "Backpack", "https://backpack.app/download"),
];
