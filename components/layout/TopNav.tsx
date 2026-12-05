"use client";

import { useEffect, useState } from "react";
import { useMarket } from "@/components/providers/MarketProvider";
import { Wordmark } from "@/components/ui/Logo";
import { ConnectWalletButton } from "@/components/wallet/ConnectWalletButton";
import { cn } from "@/lib/cn";
import { fmtPrice } from "@/lib/format";
import { pad2, splitDuration } from "@/lib/round";

const LINKS = [
  { id: "market", label: "Market" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "previous", label: "Previous Rounds" },
  { id: "how", label: "How It Works" },
];

function useScrollSpy(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const onScroll = () => {
      const probe = window.scrollY + 160;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top + window.scrollY <= probe) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return active;
}

export function TopNav() {
  const m = useMarket();
  const active = useScrollSpy(LINKS.map((l) => l.id));
  const r = m.current;
  const left = splitDuration((r.locked ? r.info.settle : r.info.lock) - m.now);
  const clockLabel = r.info.kind === "daily" ? (r.locked ? "Settles" : "Daily locks") : "Closes";

  return (
    <header className="sticky top-0 z-40 bg-ink-950/80 shadow-[0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-5 px-4 sm:px-6 xl:gap-7">
        <a href="#market" className="flex shrink-0 items-center gap-3" aria-label="BOTTOM home">
          <Wordmark />
          <span className="hidden rounded-sm bg-ink-800 px-1.5 py-0.5 font-mono text-[10.5px] text-fg-subtle sm:inline">$BOTTOM</span>
        </a>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-[14px] transition-colors hover:bg-ink-800 hover:text-fg",
                active === l.id ? "text-fg" : "text-fg-muted",
              )}
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 sm:gap-5">
          <div className="flex items-baseline gap-2">
            <span className="hidden font-mono text-[12px] text-fg-subtle sm:inline">BTC</span>
            {m.price !== null ? (
              <span key={m.tickAt} className="anim-price font-mono text-[14px] text-fg tnum">
                {fmtPrice(m.price)}
              </span>
            ) : (
              <span className="font-mono text-[14px] text-fg-faint">—</span>
            )}
          </div>
          <span className="hidden h-5 w-px bg-white/[0.08] md:block lg:hidden xl:block" />
          <div className="hidden items-baseline gap-2 whitespace-nowrap md:flex lg:hidden xl:flex" title="Time until predictions lock">
            <span className="font-mono text-[12px] text-fg-subtle">{clockLabel}</span>
            <span className="font-mono text-[14px] text-fg tnum">
              {left.d > 0 ? `${left.d}d ` : ""}
              {pad2(left.h)}:{pad2(left.m)}:{pad2(left.s)}
            </span>
          </div>
          <ConnectWalletButton />
        </div>
      </div>

      <nav className="scrollbar-none flex overflow-x-auto px-2 shadow-[0_-1px_0_rgba(255,255,255,0.05)] lg:hidden" aria-label="Sections">
        {LINKS.map((l) => (
          <a
            key={l.id}
            href={`#${l.id}`}
            className={cn(
              "shrink-0 border-b-2 px-3 py-2.5 text-[13px] transition-colors",
              active === l.id ? "border-accent text-fg" : "border-transparent text-fg-muted",
            )}
          >
            {l.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
