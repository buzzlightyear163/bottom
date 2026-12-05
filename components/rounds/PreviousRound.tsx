"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { ArrowUpRight, CheckGlyph, EmptyState, Panel, PanelHeader, Stat } from "@/components/ui/primitives";
import { fmtDate, fmtDayTime, fmtInt, fmtSol, fmtUsd, shortAddr } from "@/lib/format";
import { pad3 } from "@/lib/round";

export function PreviousRound() {
  const m = useMarket();
  const r = m.previous;

  return (
    <Panel id="previous" className="mt-5 scroll-mt-28 overflow-hidden">
      <PanelHeader
        title="Previous round"
        right={
          r ? (
            <span className="font-mono tnum">
              Round {pad3(r.number)} · {fmtDate(r.start)} – {fmtDate(r.close)}
            </span>
          ) : undefined
        }
      />
      {r ? (
        <>
          <div className="grid grid-cols-2 border-y border-white/[0.05] sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-white/[0.05]">
            <Stat label="Actual BTC low" value={fmtUsd(r.actualLow)} sub="At the weekly close" />
            <Stat label="Winning prediction" value={fmtUsd(r.winningPrediction)} sub={`Out of ${fmtInt(r.entries)} calls`} />
            <Stat label="Winner" value={shortAddr(r.winner)} sub={`Signed ${fmtDayTime(r.winnerSignedAt)} UTC`} />
            <Stat label="Difference" value={fmtUsd(Math.abs(r.actualLow - r.winningPrediction))} sub="Closest call" />
            <Stat label="Creator fees paid" value={fmtSol(r.feesPaidSol)} valueClassName="text-accent" sub="Sent to the winner" />
            <Stat
              label="Status"
              value={
                <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-accent/[0.12] px-2.5 text-[13px] tracking-[0.1em] text-accent">
                  <CheckGlyph className="size-3" />
                  PAID
                </span>
              }
              sub="Settled on-chain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[13px]">
            <span className="text-fg-subtle">
              Payout transaction <span className="ml-1.5 font-mono text-fg-muted">{shortAddr(r.payoutTx)}</span>
            </span>
            <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-fg-muted transition-colors hover:text-fg">
              View on explorer <ArrowUpRight />
            </a>
          </div>
        </>
      ) : (
        <div className="grid border-t border-white/[0.05] md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <EmptyState
            align="start"
            className="py-10 md:px-8"
            title={`Round ${pad3(m.round.number)} is the first round`}
            body={`It settles ${fmtDate(m.round.close)} at 23:59 UTC. The actual low, the winning call and the payout transaction are published here right after.`}
          />
          <ul className="grid grid-cols-2 gap-px border-t border-white/[0.05] bg-white/[0.04] md:border-l md:border-t-0">
            {["Actual BTC low", "Winning prediction", "Winner", "Payout transaction"].map((k) => (
              <li key={k} className="bg-ink-850 px-5 py-5">
                <div className="eyebrow">{k}</div>
                <div className="mt-2 font-mono text-[20px] text-fg-faint">Pending</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
