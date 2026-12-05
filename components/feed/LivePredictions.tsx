"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { DemoTag, EmptyState, LiveDot, Panel, PanelHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { fmtInt, fmtPct, fmtUsd, shortAddr, timeAgo } from "@/lib/format";

export function LivePredictions() {
  const m = useMarket();
  const r = m.current;
  const daily = r.info.kind === "daily";
  const live = r.predictionsStatus !== "unavailable";
  const low = r.target;

  return (
    <Panel id="feed" className="flex min-w-0 scroll-mt-28 flex-col overflow-hidden">
      <PanelHeader
        title={daily ? "Live calls · today's close" : "Live predictions"}
        right={
          live ? (
            <span className="flex items-center gap-2">
              {m.demo && <DemoTag />}
              <LiveDot />
              <span className="font-mono text-fg tnum">{fmtInt(r.consensus.count)}</span> total
            </span>
          ) : undefined
        }
      />
      {r.recent.length ? (
        <>
          <div className="scrollbar-thin overflow-x-auto border-t border-white/[0.05]">
            <table className="w-full min-w-[560px] border-collapse text-[14px]">
              <thead>
                <tr className="text-[12px] text-fg-subtle">
                  <th className="px-5 py-3 text-left font-medium">Wallet</th>
                  <th className="px-5 py-3 text-right font-medium">Prediction</th>
                  <th className="px-5 py-3 text-right font-medium">{daily ? "Distance from spot" : "Distance from current low"}</th>
                  <th className="px-5 py-3 text-right font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {r.recent.map((p) => {
                  const pct = low ? ((p.price - low) / low) * 100 : null;
                  const fresh = m.now - p.submittedAt < 4000;
                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        "border-t border-white/[0.04] transition-colors hover:bg-white/[0.025]",
                        fresh && "anim-row",
                        p.you && "bg-accent/[0.06]",
                      )}
                    >
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2 whitespace-nowrap font-mono text-fg-muted">
                          {shortAddr(p.wallet)}
                          {p.you && <span className="rounded-sm bg-accent/15 px-1.5 py-px text-[10.5px] tracking-[0.06em] text-accent">YOU</span>}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[15px] text-fg tnum whitespace-nowrap">
                        {fmtUsd(p.price, p.price % 1 ? 2 : 0)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tnum whitespace-nowrap">
                        {pct !== null ? (
                          <>
                            <span className="text-fg">{fmtPct(pct)}</span>
                            <span className="ml-3 text-fg-subtle">{fmtUsd(p.price - low!, 0)}</span>
                          </>
                        ) : (
                          <span className="text-fg-faint">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-fg-subtle tnum whitespace-nowrap">{timeAgo(m.now - p.submittedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-auto border-t border-white/[0.05] px-5 py-3 text-[13px] text-fg-subtle">
            {m.demo
              ? "Demo feed until launch. Real calls are wallet-signed messages with public timestamps."
              : "Newest first. Every row is a wallet-signed message with a public timestamp."}
          </p>
        </>
      ) : (
        <EmptyState
          className="flex-1 border-t border-white/[0.05] py-16"
          title={live ? (r.locked ? "No calls this round" : "No calls yet this round") : "Calls appear here the moment they're signed"}
          body={
            live
              ? `The first signed prediction will show up here, with its distance from ${daily ? "spot" : "the current weekly low"}.`
              : `Submissions open at launch. Each call is shown with its wallet, price, distance from ${daily ? "spot" : "the current low"} and signing time.`
          }
        />
      )}
    </Panel>
  );
}
