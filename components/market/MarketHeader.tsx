"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { DemoTag, LiveDot } from "@/components/ui/primitives";
import { POT_SPLIT } from "@/lib/config";

export function MarketHeader() {
  const m = useMarket();
  const weekly = m.views.weekly;
  const daily = m.views.daily;
  return (
    <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="grid-backdrop pointer-events-none absolute -inset-x-10 -top-12 bottom-[-40px] -z-10" aria-hidden />

      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12px] tracking-[0.06em] text-fg-muted">
          <span className="inline-flex h-7 items-center gap-2 rounded-md bg-accent/10 px-2.5 text-accent">
            <LiveDot />
            LIVE
          </span>
          <span>BTC/USD</span>
          <span className="text-fg-faint">/</span>
          <span>DAILY LOCKS {daily.info.lockLabel.toUpperCase()}</span>
          <span className="hidden text-fg-faint sm:inline">/</span>
          <span>WEEKLY CLOSES {weekly.info.lockLabel.toUpperCase()}</span>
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
          Predict Bitcoin&rsquo;s low this week, or where it closes today.
          <br />
          <span className="text-fg">Closest call takes the creator fees.</span>
        </p>
      </div>

      <PrizePools />
    </div>
  );
}

function PrizePools() {
  const m = useMarket();
  const w = m.views.weekly;
  const d = m.views.daily;
  const ready = w.potStatus === "ready" && w.pot !== null;
  return (
    <div className="surface-mint relative overflow-hidden px-6 pb-6 pt-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-fg-muted">Weekly pot</span>
        {m.demo ? <DemoTag /> : <span className="font-mono text-[12px] text-fg-subtle">{w.info.label}</span>}
      </div>

      {ready ? (
        <div className="mt-3 flex items-baseline gap-2.5">
          <span key={w.potTickAt} className="anim-price font-mono text-[48px] leading-none tracking-[-0.035em] text-fg tnum sm:text-[54px]">
            {w.pot!.toFixed(2)}
          </span>
          <span className="font-mono text-[20px] text-accent">SOL</span>
        </div>
      ) : w.potStatus === "loading" ? (
        <div className="mt-3 h-[48px] w-48 rounded-md bg-ink-800" aria-label="Loading prize pool" />
      ) : (
        <div className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-fg">Opens at launch</div>
      )}

      <div className="mt-4 flex items-center justify-between rounded-md bg-ink-950/40 px-3.5 py-2.5">
        <span className="text-[13px] text-fg-muted">
          Daily pot <span className="text-fg-subtle">· paid next morning</span>
        </span>
        <span key={d.potTickAt} className="anim-price font-mono text-[15px] text-accent tnum">
          {d.potStatus === "ready" && d.pot !== null ? `${d.pot.toFixed(2)} SOL` : "At launch"}
        </span>
      </div>

      <p className="mt-3.5 text-[13px] leading-relaxed text-fg-muted">
        {m.demo ? "Demo balances until launch. " : ""}$BOTTOM creator fees, split {Math.round(POT_SPLIT.weekly * 100)}/
        {Math.round(POT_SPLIT.daily * 100)} between the weekly and the daily round. Closest call takes each pot.
      </p>
      <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-t-full bg-accent" aria-hidden />
    </div>
  );
}
