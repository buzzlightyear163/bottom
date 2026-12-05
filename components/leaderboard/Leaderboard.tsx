"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { DemoTag, EmptyState, Panel, PanelHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { fmtPrice, fmtUsd, shortAddr } from "@/lib/format";
import type { RankedPrediction } from "@/lib/predictions/types";
import { pad2 } from "@/lib/round";

const SHOWN = 8;

export function Leaderboard() {
  const m = useMarket();
  const top = m.ranked.slice(0, SHOWN);
  const mine = m.myPrediction ? m.ranked.find((r) => r.id === m.myPrediction!.id) : undefined;
  const newLow = m.newLowAt !== null && m.now - m.newLowAt < 10_000;
  const live = m.predictionsStatus !== "unavailable";
  const pool = m.poolStatus === "ready" && m.poolSol !== null ? `${m.poolSol.toFixed(2)} SOL` : null;

  return (
    <Panel id="leaderboard" className="flex min-w-0 scroll-mt-28 flex-col overflow-hidden">
      <PanelHeader
        title="Current leaders"
        right={
          m.weeklyLow !== null ? (
            <span className="flex items-center gap-2">
              {m.demo && <DemoTag />}
              <span>
                Target <span className="font-mono text-fg tnum">{fmtPrice(m.weeklyLow)}</span>
              </span>
            </span>
          ) : undefined
        }
      />
      {newLow && (
        <div className="anim-fade-up border-t border-white/[0.05] bg-accent/[0.07] px-5 py-2.5 text-[13px] text-accent">
          New weekly low printed. Leaderboard re-ranked.
        </div>
      )}
      <p className="border-t border-white/[0.05] px-5 py-3 text-[13px] leading-snug text-fg-muted">
        Ranked by distance to the current weekly low. Placement changes every time a new low prints.
      </p>

      {top.length ? (
        <>
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-[14px]">
              <thead>
                <tr className="text-[12px] text-fg-subtle">
                  <th className="px-5 py-3 text-left font-medium">Rank</th>
                  <th className="px-5 py-3 text-left font-medium">Wallet</th>
                  <th className="px-5 py-3 text-right font-medium">Prediction</th>
                  <th className="px-5 py-3 text-right font-medium">Distance</th>
                  <th className="px-5 py-3 text-right font-medium">Potential win</th>
                </tr>
              </thead>
              <tbody>
                {top.map((r) => (
                  <Row key={r.id} r={r} pot={pool} low={m.weeklyLow ?? 0} />
                ))}
                {mine && mine.rank > SHOWN && (
                  <>
                    <tr className="border-t border-white/[0.04]">
                      <td colSpan={5} className="px-5 py-1 text-center font-mono text-[12px] text-fg-faint">
                        ···
                      </td>
                    </tr>
                    <Row r={mine} pot={pool} low={m.weeklyLow ?? 0} />
                  </>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-auto border-t border-white/[0.05] px-5 py-3 text-[13px] text-fg-subtle">
            Winner takes the full pool. Ties go to the earliest signature.
          </p>
        </>
      ) : (
        <EmptyState
          className="flex-1 border-t border-white/[0.05] py-16"
          title="No leaders yet"
          body={
            live
              ? "The first signed call takes the top spot. Every new weekly low re-ranks the board."
              : "Once calls open, the closest calls to the live weekly low are ranked here in real time."
          }
        />
      )}
    </Panel>
  );
}

function Row({ r, pot, low }: { r: RankedPrediction; pot: string | null; low: number }) {
  const first = r.rank === 1;
  return (
    <tr
      className={cn(
        "border-t border-white/[0.04] transition-colors hover:bg-white/[0.025]",
        first && "bg-accent/[0.06]",
        r.you && !first && "bg-accent/[0.035]",
      )}
    >
      <td className="relative px-5 py-3 font-mono tnum">
        {first && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden />}
        <span className={first ? "text-accent" : "text-fg-subtle"}>{pad2(r.rank)}</span>
      </td>
      <td className="px-5 py-3">
        <span className="flex items-center gap-2 whitespace-nowrap font-mono text-fg-muted">
          {shortAddr(r.wallet)}
          {r.you && <span className="rounded-sm bg-accent/15 px-1.5 py-px text-[10.5px] tracking-[0.06em] text-accent">YOU</span>}
        </span>
      </td>
      <td className="px-5 py-3 text-right font-mono text-[15px] text-fg tnum whitespace-nowrap">{fmtUsd(r.price, r.price % 1 ? 2 : 0)}</td>
      <td className="px-5 py-3 text-right font-mono tnum whitespace-nowrap">
        <span className={first ? "text-fg" : "text-fg-muted"}>{fmtUsd(r.distance)}</span>
        {low > 0 && <span className="ml-2 text-[12px] text-fg-subtle">{((r.distance / low) * 100).toFixed(3)}%</span>}
      </td>
      <td className={cn("px-5 py-3 text-right font-mono tnum whitespace-nowrap", first ? "text-accent" : "text-fg-subtle")}>{pot ?? "—"}</td>
    </tr>
  );
}
