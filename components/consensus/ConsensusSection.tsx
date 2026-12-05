"use client";

import { useMemo } from "react";
import { DistributionChart, type DistMarker } from "@/components/consensus/DistributionChart";
import { useMarket } from "@/components/providers/MarketProvider";
import { Dash, DemoTag, EmptyState, LiveDot, Panel, PanelHeader, Stat } from "@/components/ui/primitives";
import { CONSENSUS } from "@/lib/config";
import { fmtInt, fmtK, fmtPct, fmtShare, fmtUsd } from "@/lib/format";
import { countBelow, countInRange, histogram, shareBelow } from "@/lib/predictions/stats";

export function ConsensusSection() {
  const m = useMarket();
  const r = m.current;
  const daily = r.info.kind === "daily";
  const c = r.consensus;
  const d = c.domain;
  const live = r.predictionsStatus !== "unavailable";
  const open = r.chart.open;
  const show = c.formed && d !== null && m.price !== null && r.target !== null;

  const hist = useMemo(() => (d ? histogram(r.sortedPrices, d.min, d.max, d.bin) : null), [r.sortedPrices, d]);
  const vsSpot = (v: number) => (m.price ? ((v - m.price) / m.price) * 100 : 0);

  type Insight = { lead: number; leadText: string; leadSub: string; second: string; third: string };
  let insight: Insight | null = null;
  if (show) {
    if (daily) {
      const near = countInRange(r.sortedPrices, m.price! * 0.995, m.price! * 1.005) / c.count;
      const med = vsSpot(c.median);
      insight = {
        lead: c.tail.share,
        leadText: "of calls expect a red day, a close below today's open.",
        leadSub: `Open ${fmtUsd(open ?? 0, 0)} at 00:00 UTC.`,
        second: `The median call sits ${fmtPct(Math.abs(med), 2, false)} ${med < 0 ? "under" : "over"} spot.`,
        third: `${fmtShare(near)} of calls are within ±0.5% of spot.`,
      };
    } else {
      const threshold = m.price! * (1 - CONSENSUS.deepMove);
      const medVsLow = ((c.median - r.target!) / r.target!) * 100;
      const near = countInRange(r.sortedPrices, r.target! * (1 - CONSENSUS.nearLow), r.target! * (1 + CONSENSUS.nearLow)) / c.count;
      insight = {
        lead: countBelow(r.sortedPrices, threshold + 0.005) / c.count,
        leadText: "of predictions currently expect another 10%+ move lower.",
        leadSub: `Calls at or below ${fmtUsd(threshold, 0)}, spot −10%.`,
        second: `The median call sits ${fmtPct(Math.abs(medVsLow), 1, false)} ${medVsLow < 0 ? "under" : "over"} the current weekly low.`,
        third: `${fmtShare(near)} of calls are within ±1% of the current low.`,
      };
    }
  }

  const markers: DistMarker[] = [];
  if (show) {
    markers.push({ key: "spot", value: m.price!, label: "SPOT", tone: "fg" });
    if (daily && open !== null) markers.push({ key: "open", value: open, label: "OPEN", tone: "muted" });
    if (!daily) markers.push({ key: "low", value: r.target!, label: "LOW", tone: "muted" });
    markers.push({ key: "median", value: c.median, label: "MEDIAN", tone: "accent" });
    markers.push({ key: "avg", value: c.mean, label: "AVG", tone: "subtle" });
    const mine = r.myPrediction?.price ?? m.draftCall;
    if (mine) markers.push({ key: "you", value: mine, label: "YOU", tone: "solid" });
  }

  return (
    <Panel className="mt-5 overflow-hidden" aria-labelledby="consensus-title">
      <PanelHeader
        title={<span id="consensus-title">{daily ? "Close consensus · today" : "Market consensus · this week"}</span>}
        right={
          live ? (
            <span className="flex items-center gap-2">
              {m.demo && <DemoTag />}
              <LiveDot />
              <span className="font-mono text-fg tnum">{fmtInt(c.count)}</span> {m.demo ? "calls" : "signed calls"}
            </span>
          ) : (
            <span>Opens with the first calls</span>
          )
        }
      />

      <div className="grid grid-cols-2 border-y border-white/[0.05] lg:grid-cols-4 lg:divide-x lg:divide-white/[0.05]">
        <Stat
          label="Median prediction"
          value={show ? fmtUsd(c.median, 0) : <Dash />}
          valueClassName="text-[28px]"
          sub={show ? `${fmtPct(vsSpot(c.median))} vs spot` : "Middle of all calls"}
        />
        <Stat
          className="border-l border-white/[0.05] lg:border-l-0"
          label="Average prediction"
          value={show ? fmtUsd(c.mean, 0) : <Dash />}
          valueClassName="text-[28px]"
          sub={show ? `${fmtPct(vsSpot(c.mean))} vs spot` : "Mean of all calls"}
        />
        <Stat
          className="border-t border-white/[0.05] lg:border-t-0"
          label="Most crowded range"
          value={
            show ? (
              <>
                {fmtUsd(c.crowded.lo, 0)} –<wbr /> {fmtUsd(c.crowded.hi, 0)}
              </>
            ) : (
              <Dash />
            )
          }
          valueClassName="text-[22px] xl:text-[28px] max-sm:whitespace-normal max-sm:text-[19px] max-sm:leading-tight"
          sub={show ? `${fmtShare(c.crowded.share)} of all calls` : "Densest price window"}
        />
        <Stat
          className="border-l border-t border-white/[0.05] lg:border-t-0"
          label={daily ? "Red-day calls" : "Bearish tail"}
          value={show ? fmtShare(c.tail.share) : <Dash />}
          valueClassName="text-[28px]"
          sub={
            show
              ? daily
                ? `${fmtInt(c.tail.count)} below the open`
                : `${fmtInt(c.tail.count)} calls below ${fmtK(c.tail.below)}`
              : daily
                ? "Calls below today's open"
                : "Calls far under the low"
          }
        />
      </div>

      {show && hist && d && insight ? (
        <>
          <div className="px-5 pt-5">
            <div className="h-[230px] sm:h-[270px]">
              <DistributionChart
                bins={hist.bins}
                binMax={hist.max}
                total={c.count}
                min={d.min}
                max={d.max}
                tick={d.tick}
                tailBelow={c.tail.below}
                tailLabel={daily ? "BELOW TODAY'S OPEN" : undefined}
                crowded={c.crowded}
                markers={markers}
                cumulative={(p) => shareBelow(r.sortedPrices, p)}
              />
            </div>
          </div>
          <div className="mt-4 grid border-t border-white/[0.05] md:grid-cols-[1.5fr_1fr_1fr] md:divide-x md:divide-white/[0.05]">
            <div className="px-5 py-5">
              <p className="text-[18px] font-medium leading-snug tracking-[-0.01em] text-fg">
                <span className="font-mono text-accent tnum">{fmtShare(insight.lead, 0)}</span> {insight.leadText}
              </p>
              <p className="mt-1.5 text-[13px] text-fg-subtle">{insight.leadSub}</p>
            </div>
            <p className="border-t border-white/[0.05] px-5 py-5 text-[14px] leading-relaxed text-fg-muted md:border-t-0">{insight.second}</p>
            <p className="border-t border-white/[0.05] px-5 py-5 text-[14px] leading-relaxed text-fg-muted md:border-t-0">{insight.third}</p>
          </div>
        </>
      ) : (
        <EmptyState
          className="py-14"
          title={live ? `Consensus forms after the first ${CONSENSUS.minCalls} calls` : "Consensus opens with the first calls"}
          body={
            live
              ? "Median, average, the most crowded range and the tail update live as signed calls arrive."
              : "Once submissions open at launch, this becomes a live read of where the market thinks Bitcoin lands."
          }
        />
      )}
    </Panel>
  );
}
