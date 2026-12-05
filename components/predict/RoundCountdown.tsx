"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { cn } from "@/lib/cn";
import { ROUND_CONFIG } from "@/lib/config";
import { DAY, pad2, splitDuration } from "@/lib/round";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Segmented countdown + a seven-day bar showing where the round stands. */
export function RoundCountdown() {
  const m = useMarket();
  const left = splitDuration(m.round.close - m.now);
  const units: Array<[number, string]> = [
    [left.d, "days"],
    [left.h, "hrs"],
    [left.m, "min"],
    [left.s, "sec"],
  ];
  const today = Math.min(6, Math.max(0, Math.floor((m.now - m.round.start) / DAY)));
  const intoToday = Math.min(1, Math.max(0, (m.now - (m.round.start + today * DAY)) / DAY));

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-fg-muted">{m.locked ? "Round locked" : "Round closes in"}</span>
        <span className="font-mono text-[12px] text-fg-subtle">{ROUND_CONFIG.closeLabel}</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2" role="timer" aria-label={`${left.d} days ${left.h} hours ${left.m} minutes left`}>
        {units.map(([v, u], i) => (
          <div key={u} className="tile px-2 pb-2.5 pt-3 text-center">
            <div className={cn("font-mono text-[28px] leading-none tracking-[-0.02em] tnum", i === 3 ? "text-fg-muted" : "text-fg")}>{pad2(v)}</div>
            <div className="mt-2 text-[11px] text-fg-subtle">{u}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1" aria-hidden>
        {DAYS.map((d, i) => (
          <div key={i}>
            <div className="h-1 overflow-hidden rounded-full bg-ink-750">
              <div
                className={cn("h-full rounded-full", i < today ? "bg-fg/40" : "bg-accent")}
                style={{ width: i < today ? "100%" : i === today ? `${intoToday * 100}%` : "0%" }}
              />
            </div>
            <div className={cn("mt-1.5 text-center font-mono text-[10.5px]", i === today ? "text-fg" : "text-fg-faint")}>{d}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
