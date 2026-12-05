"use client";

import { useMarket, type RoundView } from "@/components/providers/MarketProvider";
import { LiveDot } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { fmtInt } from "@/lib/format";
import { pad2, splitDuration } from "@/lib/round";
import type { RoundKind } from "@/lib/rounds";

/** The two open markets. Selecting one switches every panel below. */
export function RoundTabs() {
  const m = useMarket();
  const order: RoundKind[] = ["weekly", "daily"];
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Rounds">
      {order.map((kind) => (
        <Tab key={kind} view={m.views[kind]} active={m.selected === kind} now={m.now} onClick={() => m.select(kind)} />
      ))}
    </div>
  );
}

function Tab({ view, active, now, onClick }: { view: RoundView; active: boolean; now: number; onClick: () => void }) {
  const { info, locked } = view;
  const until = locked ? info.settle : info.lock;
  const left = splitDuration(until - now);
  const clock = left.d > 0 ? `${left.d}d ${pad2(left.h)}:${pad2(left.m)}:${pad2(left.s)}` : `${pad2(left.h)}:${pad2(left.m)}:${pad2(left.s)}`;
  const status = info.kind === "weekly" ? "Closes in" : locked ? "Locked · settles in" : "Calls lock in";

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-[10px] px-5 pb-5 pt-4 text-left transition-[background-color,box-shadow]",
        active
          ? "bg-ink-850 shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-accent)_35%,transparent),inset_0_1px_0_rgba(255,255,255,0.04)]"
          : "bg-ink-900 shadow-[0_0_0_1px_rgba(255,255,255,0.045)] hover:bg-ink-850",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <span
            className={cn(
              "inline-flex h-6 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] tracking-[0.08em]",
              active ? "bg-accent/12 text-accent" : "bg-white/[0.05] text-fg-muted",
            )}
          >
            {!locked && <LiveDot />}
            {info.kind === "weekly" ? "WEEKLY" : "DAILY"}
          </span>
          <span className="font-mono text-[12px] text-fg-subtle">{info.label}</span>
        </span>
        <span className="font-mono text-[12px] text-fg-subtle tnum">
          {view.predictionsStatus !== "unavailable" ? `${fmtInt(view.consensus.count)} calls` : ""}
        </span>
      </div>
      <div className={cn("mt-3 text-[18px] font-semibold tracking-[-0.015em] sm:text-[20px]", active ? "text-fg" : "text-fg-muted group-hover:text-fg")}>
        {info.question}
      </div>
      <div className="mt-2 flex items-baseline gap-2 text-[13px]">
        <span className="text-fg-subtle">{status}</span>
        <span className="font-mono text-fg tnum">{clock}</span>
        <span className="text-fg-faint">·</span>
        <span className="text-fg-subtle">{info.kind === "weekly" ? "the big pot" : "paid next morning"}</span>
      </div>
      {active && <span className="absolute inset-x-5 bottom-0 h-[3px] rounded-t-full bg-accent" aria-hidden />}
    </button>
  );
}
