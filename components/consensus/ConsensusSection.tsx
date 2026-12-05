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
  const c = m.consensus;
  const d = c.domain;
  const live = m.predictionsStatus !== "unavailable";
  const show = c.formed && d !== null && m.price !== null && m.weeklyLow !== null;

  const hist = useMemo(() => (d ? histogram(m.sortedPrices, d.min, d.max, d.bin) : null), [m.sortedPrices, d]);

  const vsSpot = (v: number) => (m.price ? ((v - m.price) / m.price) * 100 : 0);

  let insights: { deepShare: number; threshold: number; medianVsLow: number; nearLowShare: number } | null = null;
  if (show) {
    const threshold = m.price! * (1 - CONSENSUS.deepMove);
    insights = {
      threshold,
      deepShare: countBelow(m.sortedPrices, threshold + 0.005) / c.count,
      medianVsLow: ((c.median - m.weeklyLow!) / m.weeklyLow!) * 100,
      nearLowShare: countInRange(m.sortedPrices, m.weeklyLow! * (1 - CONSENSUS.nearLow), m.weeklyLow! * (1 + CONSENSUS.nearLow)) / c.count,
    };
  }

  const markers: DistMarker[] = [];
  if (show) {
    markers.push({ key: "spot", value: m.price!, label: "SPOT", tone: "fg" });
    markers.push({ key: "low", value: m.weeklyLow!, label: "LOW", tone: "muted" });
    markers.push({ key: "median", value: c.median, label: "MEDIAN", tone: "accent" });
    markers.push({ key: "avg", value: c.mean, label: "AVG", tone: "subtle" });
    const mine = m.myPrediction?.price ?? m.draftCall;
    if (mine) markers.push({ key: "you", value: mine, label: "YOU", tone: "solid" });
  }

  return (
    <Panel className="mt-5 overflow-hidden" aria-labelledby="consensus-title">
      <PanelHeader
        title={<span id="consensus-title">Market consensus</span>}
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
          label="Bearish tail"
          value={show ? fmtShare(c.tailShare) : <Dash />}
          valueClassName="text-[28px]"
          sub={show ? `${fmtInt(c.tailCount)} calls below ${fmtK(c.tailBelow)}` : "Calls far under the low"}
        />
      </div>

      {show && hist && d ? (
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
                tailBelow={c.tailBelow}
                crowded={c.crowded}
                markers={markers}
                cumulative={(p) => shareBelow(m.sortedPrices, p)}
              />
            </div>
          </div>
          <div className="mt-4 grid border-t border-white/[0.05] md:grid-cols-[1.5fr_1fr_1fr] md:divide-x md:divide-white/[0.05]">
            <div className="px-5 py-5">
              <p className="text-[18px] font-medium leading-snug tracking-[-0.01em] text-fg">
                <span className="font-mono text-accent tnum">{fmtShare(insights!.deepShare, 0)}</span> of predictions currently expect another 10%+
                move lower.
              </p>
              <p className="mt-1.5 text-[13px] text-fg-subtle">
                Calls at or below <span className="font-mono tnum">{fmtUsd(insights!.threshold, 0)}</span>, spot −10%.
              </p>
            </div>
            <p className="border-t border-white/[0.05] px-5 py-5 text-[14px] leading-relaxed text-fg-muted md:border-t-0">
              The median call sits <span className="font-mono text-fg tnum">{fmtPct(Math.abs(insights!.medianVsLow), 1, false)}</span>{" "}
              {insights!.medianVsLow < 0 ? "under" : "over"} the current weekly low.
            </p>
            <p className="border-t border-white/[0.05] px-5 py-5 text-[14px] leading-relaxed text-fg-muted md:border-t-0">
              <span className="font-mono text-fg tnum">{fmtShare(insights!.nearLowShare)}</span> of calls are within ±1% of the current low.
            </p>
          </div>
        </>
      ) : (
        <EmptyState
          className="py-14"
          title={live ? `Consensus forms after the first ${CONSENSUS.minCalls} calls` : "Consensus opens with the first calls"}
          body={
            live
              ? "Median, average, the most crowded range and the bearish tail update live as signed calls arrive."
              : "Once submissions open at launch, this becomes a live read of where the market thinks Bitcoin bottoms."
          }
        />
      )}
    </Panel>
  );
}
