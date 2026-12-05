"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet } from "@/components/providers/WalletProvider";
import { Spinner } from "@/components/ui/primitives";
import { shortAddr } from "@/lib/format";

export function ConnectWalletButton() {
  const w = useWallet();
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [menu]);

  if (w.status === "connected" && w.address) {
    return (
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setMenu((v) => !v)}
          className="flex h-9 items-center gap-2 rounded-md bg-ink-800 px-3 font-mono text-[13px] text-fg transition-colors hover:bg-ink-750"
          aria-expanded={menu}
        >
          <span className="size-1.5 rounded-full bg-accent" />
          {shortAddr(w.address)}
        </button>
        {menu && (
          <div className="surface anim-fade-up absolute right-0 top-11 z-50 w-60 overflow-hidden bg-ink-800">
            <div className="border-b border-white/[0.05] px-3.5 py-3">
              <div className="text-[12px] text-fg-subtle">Connected with {w.wallet?.name}</div>
              <div className="mt-1 break-all font-mono text-[11.5px] text-fg-muted">{w.address}</div>
            </div>
            <button
              type="button"
              className="block w-full px-3.5 py-2.5 text-left text-[13.5px] text-fg-muted hover:bg-ink-750 hover:text-fg"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(w.address!);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1400);
                } catch {
                  /* clipboard can be blocked; ignore */
                }
              }}
            >
              {copied ? "Copied" : "Copy address"}
            </button>
            <button
              type="button"
              className="block w-full px-3.5 py-2.5 text-left text-[13.5px] text-fg-muted hover:bg-ink-750 hover:text-fg"
              onClick={() => {
                setMenu(false);
                void w.disconnect();
              }}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={w.openModal}
      className="flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-fg px-3.5 text-[13.5px] font-medium text-ink-950 transition-colors hover:bg-white"
    >
      {w.status === "connecting" && <Spinner />}
      {w.status === "connecting" ? "Connecting…" : "Connect Wallet"}
    </button>
  );
}
