import type { ReactNode } from "react";

const STEPS: Array<{ n: string; title: string; body: string; icon: ReactNode }> = [
  {
    n: "01",
    title: "CONNECT",
    body: "Connect your wallet.",
    icon: <path d="M3 6.5h12.5a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6.5Zm0 0V5a1 1 0 0 1 1-1h9.5M12.5 11.25h1.5" />,
  },
  {
    n: "02",
    title: "CALL",
    body: "Call the lowest BTC price this week, or where BTC closes today. One call per wallet per round.",
    icon: <path d="M2.5 5 7 10l3-2.5L14.5 14M2.5 16.5h15" />,
  },
  {
    n: "03",
    title: "WAIT",
    body: "Daily calls lock at 18:00 UTC and settle on the 00:00 UTC close. Weekly calls lock Sunday 23:59 UTC.",
    icon: <path d="M5.5 9V6.75a4.5 4.5 0 0 1 9 0V9M4.5 9h11v7.5h-11V9ZM10 12v2" />,
  },
  {
    n: "04",
    title: "WIN",
    body: "Closest call takes the pot. Daily winners are paid the next morning; the weekly round is the big pot.",
    icon: <path d="M4 10.5 8 14.5 16 5.5" />,
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="mt-24 scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-fg sm:text-[30px]">How it works</h2>
        <span className="text-[14px] text-fg-muted">Free to enter. Someone gets paid every day.</span>
      </div>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.n} className="surface group flex flex-col p-6 transition-colors hover:bg-ink-800">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[13px] text-fg-subtle">{s.n}</span>
              <svg
                viewBox="0 0 20 20"
                className="size-5 text-fg-subtle transition-colors group-hover:text-accent"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                {s.icon}
              </svg>
            </div>
            <h3 className="mt-8 text-[15px] font-semibold tracking-[0.14em] text-fg">
              {i === 3 ? <span className="floor">{s.title}</span> : s.title}
            </h3>
            <p className="mt-2.5 text-[14.5px] leading-relaxed text-fg-muted">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
