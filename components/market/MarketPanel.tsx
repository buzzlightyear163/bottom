"use client";

import { useMemo, useState, type ReactNode } from "react";
import { PriceChart, type ChartMarker } from "@/components/chart/PriceChart";
import { useMarket } from "@/components/providers/MarketProvider";
import { Dash, DemoTag, LiveDot, Panel, PanelHeader, Stat } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { fmtDate, fmtDayTime, fmtInt, fmtPct, fmtUsd } from "@/lib/format";
import { histogram } from "@/lib/predictions/stats";
import { chartDomain } from "@/lib/scale";

export function MarketPanel() {
  const m = useMarket();
  const [showHeat, setShowHeat] = useState(true);
  const [showProfile, setShowProfile] = useState(true);

  const ready = m.price !== null && m.weeklyLow !== null && m.weeklyHigh !== null;
  const domain = ready
    ? chartDomain({ low: m.weeklyLow!, high: m.weeklyHigh!, price: m.price!, sorted: m.sortedPrices })
    : { yMin: 0, yMax: 1, bin: 1, major: 1 };
  const hist = useMemo(
    () => histogram(m.sortedPrices, domain.yMin, domain.yMax, domain.bin),
    [m.sortedPrices, domain.yMin, domain.yMax, domain.bin],
  );

  const markers: ChartMarker[] = [];
  if (ready) {
    markers.push({ kind: "high", value: m.weeklyHigh!, name: "WEEK HIGH" });
    markers.push({ kind: "price", value: m.price!, name: "SPOT" });
    markers.push({ kind: "low", value: m.weeklyLow!, name: "WEEK LOW" });
    if (m.consensus.formed) markers.push({ kind: "median", value: m.consensus.median, name: "MEDIAN CALL" });
    if (m.myPrediction) markers.push({ kind: "you", value: m.myPrediction.price, name: "YOUR CALL" });
    else if (m.draftCall) markers.push({ kind: "draft", value: m.draftCall, name: "YOUR CALL" });
  }

  const weekChange = ready && m.weekOpen ? ((m.price! - m.weekOpen) / m.weekOpen) * 100 : null;
  const aboveLow = ready ? ((m.price! - m.weeklyLow!) / m.weeklyLow!) * 100 : null;
  const predictionsLive = m.predictionsStatus !== "unavailable";

  return (
    <Panel className="flex min-w-0 flex-col overflow-hidden">
      <PanelHeader
        title="Where does Bitcoin bottom this week?"
        right={
          <>
            <span className="hidden font-mono tnum sm:inline">
              {fmtDate(m.round.start)} – {fmtDate(m.round.close)}
            </span>
            <div className="flex items-center gap-1" role="group" aria-label="Chart layers">
              <Toggle on={showHeat} onClick={() => setShowHeat((v) => !v)}>
                Heatmap
              </Toggle>
              <Toggle on={showProfile} onClick={() => setShowProfile((v) => !v)}>
                Profile
              </Toggle>
            </div>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-px border-y border-white/[0.05] bg-white/[0.05] md:grid-cols-[1.35fr_1fr_1fr_1fr] lg:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1fr_1fr]">
        <Stat
          className="col-span-2 bg-ink-850 md:col-span-1 lg:col-span-2 xl:col-span-1"
          label={
            <span className="flex items-center gap-2">
              BTC / USD
              <FeedBadge status={m.priceStatus} fresh={m.tickAt > 0 && m.now - m.tickAt < 20_000} />
            </span>
          }
          value={
            m.price !== null ? (
              <span key={m.tickAt} className="anim-price">
                {fmtUsd(m.price)}
              </span>
            ) : (
              <Dash />
            )
          }
          valueClassName="text-[30px] md:text-[26px] lg:text-[32px] xl:text-[30px] 2xl:text-[34px]"
          sub={weekChange !== null ? <><span className="font-mono tnum text-fg">{fmtPct(weekChange)}</span> since Monday open</> : "Live from Coinbase"}
        />
        <Stat
          className="bg-ink-850"
          label="Weekly high"
          value={m.weeklyHigh !== null ? fmtUsd(m.weeklyHigh) : <Dash />}
          valueClassName="text-[22px] md:text-[20px] lg:text-[22px] 2xl:text-[24px]"
          sub={m.weeklyHigh !== null ? `${fmtDayTime(m.weeklyHighAt)} UTC` : " "}
        />
        <Stat
          className="bg-ink-850"
          label="Current weekly low"
          value={m.weeklyLow !== null ? <span className="floor">{fmtUsd(m.weeklyLow)}</span> : <Dash />}
          valueClassName="text-[22px] md:text-[20px] lg:text-[22px] 2xl:text-[24px]"
          sub={aboveLow !== null ? <>Spot <span className="font-mono tnum text-fg">{fmtPct(aboveLow)}</span> above</> : " "}
        />
        <Stat
          className="col-span-2 bg-ink-850 md:col-span-1 lg:col-span-2 xl:col-span-1"
          label={
            <span className="flex items-center gap-2">
              Calls
              {m.demo && <DemoTag />}
            </span>
          }
          value={predictionsLive ? fmtInt(m.consensus.count) : <Dash />}
          valueClassName="text-[22px] md:text-[20px] lg:text-[22px] 2xl:text-[24px]"
          sub={predictionsLive ? <><span className="font-mono tnum text-fg">+{m.lastHourCount}</span> in the last hour</> : "Open at launch"}
        />
      </div>

      <div className="relative h-[380px] sm:h-[460px] lg:h-auto lg:min-h-[480px] lg:flex-1">
        <div className="absolute inset-0 pt-3">
          <PriceChart
            status={m.priceStatus}
            series={m.series}
            start={m.round.start}
            close={m.round.close}
            now={m.now}
            low={m.weeklyLow}
            lowAt={m.weeklyLowAt}
            high={m.weeklyHigh}
            highAt={m.weeklyHighAt}
            yMin={domain.yMin}
            yMax={domain.yMax}
            major={domain.major}
            binSize={domain.bin}
            bins={hist.bins}
            binMax={hist.max}
            peak={hist.peak}
            below={hist.below}
            total={m.consensus.count}
            crowded={m.consensus.formed ? m.consensus.crowded : null}
            markers={markers}
            showHeat={showHeat}
            showProfile={showProfile}
            heatLabel={m.demo ? "PREDICTION HEATMAP · DEMO" : "PREDICTION HEATMAP"}
            emptyHeat={{
              title: "The prediction heatmap fills in as calls are signed.",
              body: predictionsLive ? "Be the first call this round." : "Calls open at launch. Type a price to preview yours.",
            }}
          />
        </div>
      </div>
    </Panel>
  );
}

function FeedBadge({ status, fresh }: { status: string; fresh: boolean }) {
  if (status === "live" || fresh) return <LiveDot />;
  return (
    <span className="font-mono text-[10.5px] tracking-[0.06em] text-fg-faint">
      {status === "loading" ? "LOADING" : status === "reconnecting" ? "RECONNECTING" : "OFFLINE"}
    </span>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-md px-3 text-[13px] transition-colors",
        on ? "bg-ink-800 text-fg" : "text-fg-subtle hover:bg-ink-800/60 hover:text-fg-muted",
      )}
    >
      <span className={cn("size-1.5 rounded-full", on ? "bg-accent" : "bg-fg-faint")} />
      {children}
    </button>
  );
}
