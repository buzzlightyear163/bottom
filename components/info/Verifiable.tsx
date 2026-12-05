import { CheckGlyph } from "@/components/ui/primitives";

const ITEMS: Array<[string, string]> = [
  ["BTC price sourced from live market data", "Coinbase BTC-USD, hourly + live ticks"],
  ["Predictions signed by wallet", "ed25519 message signature"],
  ["One prediction per wallet", "Enforced per public key"],
  ["Submission timestamps publicly visible", "Signed time doubles as tie-break"],
  ["Winning prediction publicly verifiable", "Recompute from the public log"],
  ["Payout transaction published after every round", "Linked on-chain, every round"],
];

export function Verifiable() {
  return (
    <section className="mt-24 grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-12">
      <div>
        <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-fg sm:text-[30px]">Verifiable by design</h2>
        <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">
          Prices, calls, timestamps and payouts are public, so anyone can recompute the winner from the same data.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ITEMS.map(([title, detail]) => (
          <li key={title} className="surface flex gap-3.5 p-5">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent/[0.12] text-accent">
              <CheckGlyph className="size-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[14.5px] font-medium leading-snug text-fg">{title}</div>
              <div className="mt-1.5 font-mono text-[12px] text-fg-subtle">{detail}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
