"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { ArrowUpRight, CheckGlyph, DemoTag, EmptyState, Panel, PanelHeader, Stat } from "@/components/ui/primitives";
import { fmtDate, fmtDayTime, fmtInt, fmtSol, fmtUsd, shortAddr } from "@/lib/format";
import type { RoundKind } from "@/lib/rounds";

/** Yesterday's daily result and last week's result, stacked. */
export function PreviousRounds() {
  return (
    <section id="previous" className="mt-5 grid scroll-mt-28 gap-5">
      <PreviousRound kind="daily" />
      <PreviousRound kind="weekly" />
    </section>
  );
}

function PreviousRound({ kind }: { kind: RoundKind }) {
  const m = useMarket();
  const view = m.views[kind];
  const r = view.previous;
  const daily = kind === "daily";

  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title={daily ? "Yesterday's daily round" : "Previous weekly round"}
        right={
          r ? (
            <span className="flex items-center gap-2">
              {m.demo && <DemoTag />}
              <span className="font-mono tnum">{daily ? r.label : `${r.label} · ${fmtDate(r.start)} – ${fmtDate(r.settle)}`}</span>
            </span>
          ) : undefined
        }
      />
      {r ? (
        <>
          <div className="grid grid-cols-2 border-y border-white/[0.05] sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-white/[0.05]">
            <Stat
              label={daily ? "BTC close 00:00 UTC" : "Actual BTC low"}
              value={fmtUsd(r.actual)}
              sub={m.demo ? "Real Coinbase price" : daily ? "Final at 00:00 UTC" : "At the weekly close"}
            />
            <Stat label="Winning prediction" value={fmtUsd(r.winningPrediction)} sub={`Out of ${fmtInt(r.entries)} calls`} />
            <Stat label="Winner" value={shortAddr(r.winner)} sub={`Signed ${fmtDayTime(r.winnerSignedAt)} UTC`} />
            <Stat label="Difference" value={fmtUsd(Math.abs(r.actual - r.winningPrediction))} sub="Closest call" />
            <Stat label={daily ? "Daily pot paid" : "Weekly pot paid"} value={fmtSol(r.paidSol)} valueClassName="text-accent" sub={m.demo ? "Example amount" : daily ? "Paid next morning" : "Sent to the winner"} />
            <Stat
              label="Status"
              value={
                m.demo ? (
                  <span className="inline-flex h-7 items-center rounded-md bg-white/[0.06] px-2.5 text-[13px] tracking-[0.1em] text-fg-muted">EXAMPLE</span>
                ) : (
                  <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-accent/[0.12] px-2.5 text-[13px] tracking-[0.1em] text-accent">
                    <CheckGlyph className="size-3" />
                    PAID
                  </span>
                )
              }
              sub={m.demo ? "How a settled round looks" : "Settled on-chain"}
            />
          </div>
          {r.payoutTx ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[13px]">
              <span className="text-fg-subtle">
                Payout transaction <span className="ml-1.5 font-mono text-fg-muted">{shortAddr(r.payoutTx)}</span>
              </span>
              <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-fg-muted transition-colors hover:text-fg">
                View on explorer <ArrowUpRight />
              </a>
            </div>
          ) : (
            <p className="px-5 py-3 text-[13px] text-fg-subtle">
              Example round. After launch, the real winner and payout transaction are published here after every {daily ? "daily close" : "weekly close"}.
            </p>
          )}
        </>
      ) : (
        <div className="grid border-t border-white/[0.05] md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <EmptyState
            align="start"
            className="py-10 md:px-8"
            title={daily ? "The first daily round settles tonight" : `${view.info.label} is the first weekly round`}
            body={
              daily
                ? `Today's close at 00:00 UTC decides it. The winning call and the payout transaction are published here the next morning.`
                : `It settles ${fmtDate(view.info.lock)} at 23:59 UTC. The actual low, the winning call and the payout transaction are published here right after.`
            }
          />
          <ul className="grid grid-cols-2 gap-px border-t border-white/[0.05] bg-white/[0.04] md:border-l md:border-t-0">
            {[daily ? "BTC close" : "Actual BTC low", "Winning prediction", "Winner", "Payout transaction"].map((k) => (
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
