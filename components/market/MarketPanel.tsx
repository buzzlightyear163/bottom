"use client";

import { useMemo, useState, type ReactNode } from "react";
import { PriceChart, type ChartMarker } from "@/components/chart/PriceChart";
import { useMarket } from "@/components/providers/MarketProvider";
import { Dash, DemoTag, LiveDot, Panel, PanelHeader, Stat } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { fmtDate, fmtDayTime, fmtHM, fmtInt, fmtPct, fmtUsd } from "@/lib/format";
import { histogram } from "@/lib/predictions/stats";
import { chartDomain, dailyChartDomain } from "@/lib/scale";

export function MarketPanel() {
  const m = useMarket();
  const r = m.current;
  const daily = r.info.kind === "daily";
  const c = r.chart;
  const [showHeat, setShowHeat] = useState(true);
  const [showProfile, setShowProfile] = useState(true);

  const ready = m.price !== null && c.low !== null && c.high !== null;
  const domain = ready
    ? daily
      ? dailyChartDomain({ low: c.low!, high: c.high!, price: m.price!, sorted: r.sortedPrices })
      : chartDomain({ low: c.low!, high: c.high!, price: m.price!, sorted: r.sortedPrices })
    : { yMin: 0, yMax: 1, bin: 1, major: 1 };
  const hist = useMemo(
    () => histogram(r.sortedPrices, domain.yMin, domain.yMax, domain.bin),
    [r.sortedPrices, domain.yMin, domain.yMax, domain.bin],
  );

  const markers: ChartMarker[] = [];
  if (ready) {
    if (daily) {
      if (c.open !== null) markers.push({ kind: "open", value: c.open, name: "DAY OPEN" });
      markers.push({ kind: "price", value: m.price!, name: "SPOT" });
    } else {
      markers.push({ kind: "high", value: c.high!, name: "WEEK HIGH" });
      markers.push({ kind: "price", value: m.price!, name: "SPOT" });
      markers.push({ kind: "low", value: c.low!, name: "WEEK LOW" });
    }
    if (r.consensus.formed) markers.push({ kind: "median", value: r.consensus.median, name: "MEDIAN CALL" });
    if (r.myPrediction) markers.push({ kind: "you", value: r.myPrediction.price, name: "YOUR CALL" });
    else if (m.draftCall) markers.push({ kind: "draft", value: m.draftCall, name: "YOUR CALL" });
  }

  const change = ready && c.open ? ((m.price! - c.open) / c.open) * 100 : null;
  const aboveLow = ready ? ((m.price! - c.low!) / c.low!) * 100 : null;
  const predictionsLive = r.predictionsStatus !== "unavailable";
  const fresh = m.tickAt > 0 && m.now - m.tickAt < 20_000;

  const small = "text-[22px] md:text-[20px] lg:text-[22px] 2xl:text-[24px]";

  return (
    <Panel className="flex min-w-0 flex-col overflow-hidden">
      <PanelHeader
        title={r.info.question}
        right={
          <>
            <span className="hidden font-mono tnum sm:inline">
              {daily ? `${r.info.label} · UTC` : `${fmtDate(r.info.start)} – ${fmtDate(r.info.lock)}`}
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
              <FeedBadge status={m.priceStatus} fresh={fresh} />
            </span>
          }
          value={
            m.price !== null ? (
              <span key={m.tickAt} className={cn("anim-price", daily && "floor")}>
                {fmtUsd(m.price)}
              </span>
            ) : (
              <Dash />
            )
          }
          valueClassName="text-[30px] md:text-[26px] lg:text-[32px] xl:text-[30px] 2xl:text-[34px]"
          sub={
            change !== null ? (
              <>
                <span className="font-mono tnum text-fg">{fmtPct(change)}</span> {daily ? "since 00:00 UTC" : "since Monday open"}
              </>
            ) : (
              "Live from Coinbase"
            )
          }
        />
        <Stat
          className="bg-ink-850"
          label={daily ? "Today's high" : "Weekly high"}
          value={c.high !== null ? fmtUsd(c.high) : <Dash />}
          valueClassName={small}
          sub={c.high !== null ? `${daily ? fmtHM(c.highAt) : fmtDayTime(c.highAt)} UTC` : " "}
        />
        <Stat
          className="bg-ink-850"
          label={daily ? "Today's low" : "Current weekly low"}
          value={c.low !== null ? daily ? fmtUsd(c.low) : <span className="floor">{fmtUsd(c.low)}</span> : <Dash />}
          valueClassName={small}
          sub={
            c.low === null ? (
              " "
            ) : daily ? (
              `${fmtHM(c.lowAt)} UTC`
            ) : (
              <>
                Spot <span className="font-mono tnum text-fg">{aboveLow !== null ? fmtPct(aboveLow) : "—"}</span> above
              </>
            )
          }
        />
        <Stat
          className="col-span-2 bg-ink-850 md:col-span-1 lg:col-span-2 xl:col-span-1"
          label={
            <span className="flex items-center gap-2">
              Calls
              {m.demo && <DemoTag />}
            </span>
          }
          value={predictionsLive ? fmtInt(r.consensus.count) : <Dash />}
          valueClassName={small}
          sub={
            !predictionsLive ? (
              "Open at launch"
            ) : r.locked ? (
              "Locked"
            ) : (
              <>
                <span className="font-mono tnum text-fg">+{r.lastHourCount}</span> in the last hour
              </>
            )
          }
        />
      </div>

      <div className="relative h-[380px] sm:h-[460px] lg:h-auto lg:min-h-[480px] lg:flex-1">
        <div className="absolute inset-0 pt-3">
          <PriceChart
            key={r.info.kind}
            status={c.status === "offline" ? "offline" : c.status === "loading" ? "loading" : m.priceStatus}
            series={c.series}
            start={r.info.start}
            close={daily ? r.info.settle : r.info.lock}
            axis={daily ? "hours" : "days"}
            lockAt={daily ? r.info.lock : undefined}
            endLabel={daily ? "CLOSE" : "LOCK"}
            now={m.now}
            low={daily ? null : c.low}
            lowAt={c.lowAt}
            high={daily ? null : c.high}
            highAt={c.highAt}
            yMin={domain.yMin}
            yMax={domain.yMax}
            major={domain.major}
            binSize={domain.bin}
            bins={hist.bins}
            binMax={hist.max}
            peak={hist.peak}
            below={hist.below}
            total={r.consensus.count}
            crowded={r.consensus.formed ? r.consensus.crowded : null}
            markers={markers}
            showHeat={showHeat}
            showProfile={showProfile}
            heatLabel={`${daily ? "CLOSE CALLS" : "PREDICTION HEATMAP"}${m.demo ? " · DEMO" : ""}`}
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
