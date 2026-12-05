"use client";

import { useMarket } from "@/components/providers/MarketProvider";
import { Panel, PanelHeader } from "@/components/ui/primitives";
import { POT_SPLIT } from "@/lib/config";
import { fmtDate } from "@/lib/format";

export function RoundSpec() {
  const m = useMarket();
  const r = m.current.info;
  const rows: Array<[string, string]> =
    r.kind === "daily"
      ? [
          ["Calls", `${r.label}, 00:00 → ${r.lockLabel}`],
          ["Settles on", "BTC/USD close at 00:00 UTC"],
          ["Winner", "Closest to the close"],
          ["Tie-break", "Earliest signed timestamp"],
          ["Payout", `Next morning · ${Math.round(POT_SPLIT.daily * 100)}% of the day's fees`],
        ]
      : [
          ["Window", `${fmtDate(r.start)} 00:00 → ${fmtDate(r.lock)} 23:59 UTC`],
          ["Settles on", "Lowest BTC/USD print in the window"],
          ["Winner", "Closest absolute distance"],
          ["Tie-break", "Earliest signed timestamp"],
          ["Payout", `After the close · ${Math.round(POT_SPLIT.weekly * 100)}% of the week's fees`],
        ];
  return (
    <Panel>
      <PanelHeader title={r.kind === "daily" ? "Daily round rules" : "Weekly round rules"} />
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
