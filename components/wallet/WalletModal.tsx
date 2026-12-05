"use client";

import { useWallet } from "@/components/providers/WalletProvider";
import { ArrowUpRight, Spinner } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export function WalletModal() {
  const w = useWallet();
  if (!w.modalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 p-3 backdrop-blur-[2px] sm:items-center"
      onMouseDown={w.closeModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-title"
        className="surface anim-fade-up w-full max-w-[400px] overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <h2 id="wallet-title" className="text-[16px] font-semibold text-fg">
            Connect a wallet
          </h2>
          <button
            type="button"
            onClick={w.closeModal}
            className="flex size-8 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-ink-800 hover:text-fg"
            aria-label="Close"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
        <ul className="space-y-1.5 px-3 pb-3">
          {w.wallets.map((a) => {
            const busy = w.connectingId === a.id;
            const row = (
              <>
                <span className="flex size-8 items-center justify-center rounded-md bg-ink-750 font-mono text-[13px] text-fg">{a.name[0]}</span>
                <span className="flex-1 text-[14.5px] text-fg">{a.name}</span>
                {busy ? (
                  <span className="flex items-center gap-1.5 text-[12.5px] text-fg-muted">
                    <Spinner /> Approve in {a.name}
                  </span>
                ) : a.detected ? (
                  <span className="font-mono text-[11px] tracking-[0.06em] text-accent">DETECTED</span>
                ) : (
                  <span className="flex items-center gap-1 text-[12.5px] text-fg-subtle">
                    Install <ArrowUpRight />
                  </span>
                )}
              </>
            );
            const cls = cn(
              "flex h-14 w-full items-center gap-3 rounded-md bg-ink-800/60 px-3.5 text-left transition-colors hover:bg-ink-800",
              busy && "bg-ink-800",
            );
            return (
              <li key={a.id}>
                {a.detected ? (
                  <button type="button" disabled={!!w.connectingId} onClick={() => void w.connect(a.id)} className={cls}>
                    {row}
                  </button>
                ) : (
                  <a href={a.installUrl} target="_blank" rel="noreferrer" className={cls}>
                    {row}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
        {w.error && <p className="mx-5 mb-3 rounded-md bg-ink-800 px-3 py-2 text-[13px] text-fg">{w.error}</p>}
        <p className="border-t border-white/[0.05] px-5 py-4 text-[13px] leading-relaxed text-fg-subtle">
          Entering only asks your wallet to sign a message. BOTTOM never requests token approvals or transfers.
        </p>
      </div>
    </div>
  );
}
