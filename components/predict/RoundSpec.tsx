"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { Panel, PanelHeader } from "@/components/ui/primitives";
import { fmtDate } from "@/lib/format";

export function RoundSpec() {
  const m = useMarket();
  const rows: Array<[string, string]> = [
    ["Window", `${fmtDate(m.round.start)} 00:00 → ${fmtDate(m.round.close)} 23:59 UTC`],
    ["Settles on", "Lowest BTC/USD print in the window"],
    ["Winner", "Closest absolute distance"],
    ["Tie-break", "Earliest signed timestamp"],
    ["Entry", "Free, one call per wallet"],
  ];
  return (
    <Panel>
      <PanelHeader title="Round rules" />
      <dl className="px-5 pb-3">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 border-t border-white/[0.05] py-2.5 first:border-t-0">
            <dt className="shrink-0 text-[13px] text-fg-subtle">{k}</dt>
            <dd className="text-right text-[13px] text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
