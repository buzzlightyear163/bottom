"use client";

import { useEffect, useState } from "react";
import { ConsensusSection } from "@/components/consensus/ConsensusSection";
import { LivePredictions } from "@/components/feed/LivePredictions";
import { HowItWorks } from "@/components/info/HowItWorks";
import { Verifiable } from "@/components/info/Verifiable";
import { Footer } from "@/components/layout/Footer";
import { TopNav } from "@/components/layout/TopNav";
import { Leaderboard } from "@/components/leaderboard/Leaderboard";
import { MarketHeader } from "@/components/market/MarketHeader";
import { MarketPanel } from "@/components/market/MarketPanel";
import { PredictionPanel } from "@/components/predict/PredictionPanel";
import { RoundSpec } from "@/components/predict/RoundSpec";
import { MarketProvider, useMarket } from "@/components/providers/MarketProvider";
import { WalletProvider } from "@/components/providers/WalletProvider";
import { PreviousRounds } from "@/components/rounds/PreviousRound";
import { RoundTabs } from "@/components/market/RoundTabs";
import { Wordmark } from "@/components/ui/Logo";
import { WalletModal } from "@/components/wallet/WalletModal";
import type { DataSources } from "@/lib/data/types";
import { useMounted } from "@/lib/hooks/useMounted";
import type { WalletAdapter } from "@/lib/wallet/types";

/**
 * The terminal. Market state depends on the current time, so it renders on the
 * client only; the server HTML ships a quiet frame instead.
 */
export function App({
  createSources,
  wallets,
  notice,
}: {
  /** Called once on the client. Production passes createLiveSources. */
  createSources: () => DataSources;
  wallets?: WalletAdapter[];
  /** Optional line in the footer (e.g. for a preview build). */
  notice?: string;
}) {
  const mounted = useMounted();
  if (!mounted) return <BootFrame />;
  return <Mounted createSources={createSources} wallets={wallets} notice={notice} />;
}

function Mounted({ createSources, wallets, notice }: { createSources: () => DataSources; wallets?: WalletAdapter[]; notice?: string }) {
  const [sources] = useState(createSources);
  // A new UTC day starts a new daily round: remount the market so every round reloads cleanly.
  const [day, setDay] = useState(() => Math.floor(Date.now() / 86_400_000));
  useEffect(() => {
    const id = setInterval(() => setDay(Math.floor(Date.now() / 86_400_000)), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <WalletProvider adapters={wallets}>
      <MarketProvider key={day} sources={sources}>
        <Terminal notice={notice} />
      </MarketProvider>
    </WalletProvider>
  );
}

function Terminal({ notice }: { notice?: string }) {
  const m = useMarket();
  const footerNotice =
    notice ?? (m.demo ? "Demo data until launch: calls, prize pots and the example rounds are simulated. BTC price is live from Coinbase." : undefined);
  return (
    <>
      <TopNav />
      <main className="mx-auto max-w-[1440px] overflow-x-clip px-4 sm:px-6">
        <section id="market" className="scroll-mt-28 pt-10 sm:pt-14">
          <MarketHeader />
          <div className="mt-10">
            <RoundTabs />
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_400px]">
            <MarketPanel />
            <aside className="flex min-w-0 flex-col gap-5">
              <PredictionPanel />
              <RoundSpec />
            </aside>
          </div>
        </section>

        <ConsensusSection />

        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <LivePredictions />
          <Leaderboard />
        </div>

        <PreviousRounds />
        <HowItWorks />
        <Verifiable />
      </main>
      <Footer notice={footerNotice} />
      <WalletModal />
    </>
  );
}

function BootFrame() {
  return (
    <div className="min-h-dvh">
      <div className="shadow-[0_1px_0_rgba(255,255,255,0.05)]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center px-4 sm:px-6">
          <Wordmark />
        </div>
      </div>
      <div className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6">
        <div className="h-[74px] w-[min(640px,80%)] rounded-md bg-ink-850" />
        <div className="mt-6 h-5 w-72 rounded bg-ink-850" />
      </div>
    </div>
  );
}
