"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { DemoTag, LiveDot } from "@/components/ui/primitives";
import { ROUND_CONFIG } from "@/lib/config";
import { pad3 } from "@/lib/round";

export function MarketHeader() {
  const m = useMarket();
  return (
    <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="grid-backdrop pointer-events-none absolute -inset-x-10 -top-12 bottom-[-40px] -z-10" aria-hidden />

      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12px] tracking-[0.06em] text-fg-muted">
          {m.locked ? (
            <span className="inline-flex h-7 items-center rounded-md bg-ink-800 px-2.5 text-fg">LOCKED</span>
          ) : (
            <span className="inline-flex h-7 items-center gap-2 rounded-md bg-accent/10 px-2.5 text-accent">
              <LiveDot />
              LIVE
            </span>
          )}
          <span>ROUND {pad3(m.round.number)}</span>
          <span className="text-fg-faint">/</span>
          <span>
            {ROUND_CONFIG.asset}/{ROUND_CONFIG.quote}
          </span>
          <span className="hidden text-fg-faint sm:inline">/</span>
          <span>CLOSES {ROUND_CONFIG.closeLabel.toUpperCase()}</span>
          {m.demo && (
            <span className="inline-flex h-7 items-center rounded-md bg-white/[0.06] px-2.5 text-fg-muted" title="BTC price is live">
              DEMO DATA UNTIL LAUNCH
            </span>
          )}
        </div>

        <h1 className="mt-7 text-[clamp(40px,5.6vw,74px)] font-semibold leading-[0.95] tracking-[-0.045em] text-fg">
          CALL THE <span className="floor">BOTTOM.</span>
        </h1>
        <p className="mt-8 text-[17px] leading-[1.55] text-fg-muted sm:text-[18px]">
          Predict Bitcoin&rsquo;s lowest price this week.
          <br />
          <span className="text-fg">Closest call takes the creator fees.</span>
        </p>
      </div>

      <PrizePool />
    </div>
  );
}

function PrizePool() {
  const m = useMarket();
  const ready = m.poolStatus === "ready" && m.poolSol !== null;
  return (
    <div className="surface-mint relative overflow-hidden px-6 pb-7 pt-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-fg-muted">Prize pool</span>
        {m.demo ? <DemoTag /> : <span className="font-mono text-[12px] text-fg-subtle">Round {pad3(m.round.number)}</span>}
      </div>

      {ready ? (
        <div className="mt-4 flex items-baseline gap-2.5">
          <span key={m.poolTickAt} className="anim-price font-mono text-[50px] leading-none tracking-[-0.035em] text-fg tnum sm:text-[56px]">
            {m.poolSol!.toFixed(2)}
          </span>
          <span className="font-mono text-[20px] text-accent">SOL</span>
        </div>
      ) : m.poolStatus === "loading" ? (
        <div className="mt-4 h-[50px] w-48 rounded-md bg-ink-800" aria-label="Loading prize pool" />
      ) : (
        <div className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-fg">Opens at launch</div>
      )}

      <p className="mt-4 text-[13.5px] leading-relaxed text-fg-muted">
        {ready && m.demo
          ? "Demo balance until launch. The real pool is $BOTTOM creator fees, and the closest call takes all of it."
          : ready
          ? "Creator fees from $BOTTOM, accruing live. The closest call takes all of it."
          : "Funded by $BOTTOM creator fees. The live balance shows here once trading opens, and the closest call takes all of it."}
      </p>
      <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-t-full bg-accent" aria-hidden />
    </div>
  );
}
