"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { INJECTED_WALLETS } from "@/lib/wallet/injected";
import type { WalletAdapter } from "@/lib/wallet/types";

type WalletStatus = "disconnected" | "connecting" | "connected";

type WalletContextValue = {
  wallets: WalletAdapter[];
  status: WalletStatus;
  address: string | null;
  wallet: WalletAdapter | null;
  connectingId: string | null;
  error: string | null;
  modalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  connect: (id: string) => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage: (message: string) => Promise<string>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

/**
 * Wallet state for the app. Swap `adapters` for real ones
 * (the defaults talk to injected Phantom / Solflare / Backpack) — the UI won't change.
 */
export function WalletProvider({ children, adapters = INJECTED_WALLETS }: { children: ReactNode; adapters?: WalletAdapter[] }) {
  const [status, setStatus] = useState<WalletStatus>("disconnected");
  const [address, setAddress] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletAdapter | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const openModal = useCallback(() => {
    setError(null);
    setModalOpen(true);
  }, []);
  const closeModal = useCallback(() => {
    setModalOpen(false);
    setConnectingId(null);
    setStatus((s) => (s === "connecting" ? "disconnected" : s));
  }, []);

  const connect = useCallback(
    async (id: string) => {
      const adapter = adapters.find((a) => a.id === id);
      if (!adapter) return;
      setConnectingId(id);
      setError(null);
      setStatus("connecting");
      try {
        const { publicKey } = await adapter.connect();
        setWallet(adapter);
        setAddress(publicKey);
        setStatus("connected");
        setModalOpen(false);
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "Connection was cancelled.");
        setStatus("disconnected");
      } finally {
        setConnectingId(null);
      }
    },
    [adapters],
  );

  const disconnect = useCallback(async () => {
    await wallet?.disconnect();
    setWallet(null);
    setAddress(null);
    setStatus("disconnected");
  }, [wallet]);

  const signMessage = useCallback(
    async (message: string) => {
      if (!wallet) throw new Error("Wallet not connected");
      return wallet.signMessage(message);
    },
    [wallet],
  );

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeModal();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, closeModal]);

  const value = useMemo(
    () => ({
      wallets: adapters,
      status,
      address,
      wallet,
      connectingId,
      error,
      modalOpen,
      openModal,
      closeModal,
      connect,
      disconnect,
      signMessage,
    }),
    [adapters, status, address, wallet, connectingId, error, modalOpen, openModal, closeModal, connect, disconnect, signMessage],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>");
  return ctx;
}
