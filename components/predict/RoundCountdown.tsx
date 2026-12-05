"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { cn } from "@/lib/cn";
import { DAY, HOUR, pad2, splitDuration } from "@/lib/round";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Segmented countdown + a bar showing where the round stands. */
export function RoundCountdown() {
  const m = useMarket();
  const r = m.current;
  const daily = r.info.kind === "daily";
  const until = r.locked ? r.info.settle : r.info.lock;
  const left = splitDuration(until - m.now);
  const units: Array<[number, string]> = daily
    ? [
        [left.h + left.d * 24, "hrs"],
        [left.m, "min"],
        [left.s, "sec"],
      ]
    : [
        [left.d, "days"],
        [left.h, "hrs"],
        [left.m, "min"],
        [left.s, "sec"],
      ];
  const title = daily ? (r.locked ? "Calls locked · settles in" : "Calls lock in") : r.locked ? "Round locked" : "Round closes in";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-fg-muted">{title}</span>
        <span className="font-mono text-[12px] text-fg-subtle">{r.locked ? r.info.settleLabel : r.info.lockLabel}</span>
      </div>
      <div className={cn("mt-3 grid gap-2", daily ? "grid-cols-3" : "grid-cols-4")} role="timer">
        {units.map(([v, u], i) => (
          <div key={u} className="tile px-2 pb-2.5 pt-3 text-center">
            <div className={cn("font-mono text-[28px] leading-none tracking-[-0.02em] tnum", i === units.length - 1 ? "text-fg-muted" : "text-fg")}>
              {pad2(v)}
            </div>
            <div className="mt-2 text-[11px] text-fg-subtle">{u}</div>
          </div>
        ))}
      </div>
      {daily ? <DayBar /> : <WeekBar />}
    </div>
  );
}

function WeekBar() {
  const m = useMarket();
  const r = m.current;
  const today = Math.min(6, Math.max(0, Math.floor((m.now - r.info.start) / DAY)));
  const intoToday = Math.min(1, Math.max(0, (m.now - (r.info.start + today * DAY)) / DAY));
  return (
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
  );
}

/** 24 hours: calls window (to the lock) in mint, the locked stretch to the close in grey. */
function DayBar() {
  const m = useMarket();
  const r = m.current;
  const span = r.info.settle - r.info.start;
  const lockAt = (r.info.lock - r.info.start) / span;
  const nowAt = Math.min(1, Math.max(0, (m.now - r.info.start) / span));
  return (
    <div className="mt-4" aria-hidden>
      <div className="relative h-1 overflow-hidden rounded-full bg-ink-750">
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${Math.min(nowAt, lockAt) * 100}%` }} />
        {nowAt > lockAt && (
          <div className="absolute inset-y-0 bg-fg/40" style={{ left: `${lockAt * 100}%`, width: `${(nowAt - lockAt) * 100}%` }} />
        )}
        <div className="absolute inset-y-[-2px] w-px bg-fg" style={{ left: `${lockAt * 100}%` }} />
      </div>
      <div className="relative mt-1.5 h-4 font-mono text-[10.5px] text-fg-faint">
        <span className="absolute left-0">00:00</span>
        <span className="absolute -translate-x-1/2 text-fg-muted" style={{ left: `${lockAt * 100}%` }}>
          {pad2(Math.round((r.info.lock - r.info.start) / HOUR))}:00 lock
        </span>
        <span className="absolute right-0">24:00</span>
      </div>
    </div>
  );
}
