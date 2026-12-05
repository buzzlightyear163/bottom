import { LiveDot } from "@/components/ui/primitives";
import { Wordmark } from "@/components/ui/Logo";
import { BRAND, LINKS, ROUND_CONFIG } from "@/lib/config";
import { pad3 } from "@/lib/round";

export function Footer({ notice }: { notice?: string }) {
  const links: Array<[string, string]> = [
    ["X / Twitter", LINKS.x],
    ["Contract", LINKS.contract],
    ["DexScreener", LINKS.dexscreener],
    ["Pump.fun", LINKS.pumpfun],
  ];
  return (
    <footer className="mt-28 bg-ink-900 shadow-[0_-1px_0_rgba(255,255,255,0.05)]">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div>
            <Wordmark />
            <p className="mt-3 text-[14px] text-fg-muted">{BRAND.tagline}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[14px]" aria-label="Footer">
            <a href="#market" className="flex items-center gap-2 text-fg transition-colors hover:text-accent">
              <LiveDot />
              {ROUND_CONFIG.asset} Round {pad3(ROUND_CONFIG.number)}
            </a>
            {links.map(([label, href]) =>
              href ? (
                <a key={label} href={href} target="_blank" rel="noreferrer" className="text-fg-muted transition-colors hover:text-fg">
                  {label}
                </a>
              ) : (
                <span key={label} className="text-fg-faint" title="Available at launch">
                  {label}
                </span>
              ),
            )}
          </nav>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/[0.05] pt-6 text-[13px] text-fg-subtle md:flex-row md:items-center md:justify-between">
          <p>BOTTOM is an experimental market prediction game. Nothing on this site is financial advice.</p>
          {notice && <p className="font-mono text-[12px]">{notice}</p>}
        </div>
      </div>
    </footer>
  );
}
