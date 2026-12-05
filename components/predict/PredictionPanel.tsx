"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { RoundCountdown } from "@/components/predict/RoundCountdown";
import { useMarket } from "@/components/providers/MarketProvider";
import { useWallet } from "@/components/providers/WalletProvider";
import { CheckGlyph, DemoTag, Panel, Spinner } from "@/components/ui/primitives";
import { ROUND_CONFIG } from "@/lib/config";
import { cn } from "@/lib/cn";
import { fmtClock, fmtInt, fmtPct, fmtPrice, fmtShare, fmtUsd, parseUsd, shortAddr } from "@/lib/format";
import { buildPredictionMessage, randomNonce } from "@/lib/predictions/message";
import { shareBelow } from "@/lib/predictions/stats";
import { pad3 } from "@/lib/round";

const QUICK = [
  { label: "−5%", f: 0.95 },
  { label: "−10%", f: 0.9 },
  { label: "−15%", f: 0.85 },
];

type Phase = "idle" | "awaiting-wallet" | "signing";

export function PredictionPanel() {
  const m = useMarket();
  const w = useWallet();
  const [raw, setRaw] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const value = parseUsd(raw);
  const valid = value !== null && value >= 1000 && value <= 5_000_000;
  const { setDraftCall, myPrediction } = m;
  const predictionsLive = m.predictionsStatus !== "unavailable";

  useEffect(() => {
    setDraftCall(valid && !myPrediction ? value : null);
  }, [valid, value, myPrediction, setDraftCall]);

  const readout = useMemo(() => {
    if (!valid || value === null || m.weeklyLow === null || m.price === null) return null;
    const distance = Math.abs(value - m.weeklyLow);
    let rank = m.ranked.findIndex((r) => r.distance > distance);
    if (rank === -1) rank = m.ranked.length;
    return {
      vsLow: ((value - m.weeklyLow) / m.weeklyLow) * 100,
      vsSpot: ((value - m.price) / m.price) * 100,
      below: shareBelow(m.sortedPrices, value),
      rank: rank + 1,
    };
  }, [valid, value, m.weeklyLow, m.price, m.sortedPrices, m.ranked]);

  const sign = useCallback(
    async (address: string) => {
      if (value === null) return;
      setPhase("signing");
      setError(null);
      const message = buildPredictionMessage({
        round: m.round.number,
        price: value,
        wallet: address,
        nonce: randomNonce(),
        issuedAt: Date.now(),
      });
      setPendingMessage(message);
      try {
        const signature = await w.signMessage(message);
        await m.submitPrediction({ price: value, wallet: address, message, signature });
        setRaw("");
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "Signature was declined. Nothing was submitted.");
      } finally {
        setPhase("idle");
        setPendingMessage(null);
      }
    },
    [value, m, w],
  );

  // Continue the submit once the wallet modal connects.
  useEffect(() => {
    if (phase !== "awaiting-wallet") return;
    if (w.status === "connected" && w.address) void sign(w.address);
    else if (!w.modalOpen && w.status === "disconnected") setPhase("idle");
  }, [phase, w.status, w.address, w.modalOpen, sign]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!m.canSubmit || phase !== "idle") return;
    if (!valid) {
      setError(raw ? "Enter a valid USD price." : "Enter your call for this week's BTC low.");
      inputRef.current?.focus();
      return;
    }
    setError(null);
    if (w.status !== "connected" || !w.address) {
      setPhase("awaiting-wallet");
      w.openModal();
      return;
    }
    void sign(w.address);
  };

  const setQuick = (v: number) => {
    setRaw(fmtPrice(Math.round(v / 10) * 10, 0));
    setError(null);
  };

  const ctaLabel = m.locked ? (
    "ROUND LOCKED"
  ) : !m.canSubmit ? (
    "SUBMISSIONS OPEN AT LAUNCH"
  ) : phase === "signing" ? (
    <>
      <Spinner /> AWAITING SIGNATURE
    </>
  ) : phase === "awaiting-wallet" ? (
    <>
      <Spinner /> CONNECT WALLET TO CONTINUE
    </>
  ) : (
    "SUBMIT PREDICTION"
  );

  return (
    <Panel className="overflow-hidden">
      <div className="flex min-h-14 items-center justify-between px-5 py-3">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-fg">Your call</h2>
        {w.status === "connected" && w.address ? (
          <span className="flex items-center gap-2 font-mono text-[12.5px] text-fg-muted">
            <span className="size-1.5 rounded-full bg-accent" />
            {shortAddr(w.address)}
          </span>
        ) : (
          <span className="font-mono text-[12.5px] text-fg-subtle">Round {pad3(m.round.number)}</span>
        )}
      </div>

      <div className="mx-5 flex items-center justify-between rounded-md bg-accent/[0.07] px-3.5 py-2.5">
        <span className="text-[13px] text-fg-muted">Closest call wins</span>
        {m.poolStatus === "ready" && m.poolSol !== null ? (
          <span className="flex items-center gap-2">
            {m.demo && <DemoTag />}
            <span className="font-mono text-[15px] text-accent tnum">{m.poolSol.toFixed(2)} SOL</span>
          </span>
        ) : (
          <span className="text-[13px] text-accent">The prize pool, at launch</span>
        )}
      </div>

      {myPrediction ? (
        <Receipt />
      ) : (
        <form onSubmit={onSubmit} className="px-5 pb-5 pt-5" noValidate>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="call-input" className="text-[14px] font-medium text-fg">
              Lowest BTC price this week
            </label>
            {m.weeklyLow !== null && <span className="font-mono text-[12px] text-fg-subtle tnum">Low {fmtPrice(m.weeklyLow)}</span>}
          </div>

          <div
            className={cn(
              "mt-2.5 flex h-16 items-center rounded-md bg-ink-800 px-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] transition-shadow",
              "focus-within:shadow-[inset_0_0_0_1.5px_var(--color-accent)]",
            )}
          >
            <span className="font-mono text-[26px] text-fg-subtle">$</span>
            <input
              id="call-input"
              ref={inputRef}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="47,250"
              value={raw}
              disabled={phase !== "idle" || m.locked}
              onChange={(e) => {
                setRaw(e.target.value.replace(/[^0-9.,]/g, ""));
                setError(null);
              }}
              onBlur={() => value !== null && valid && setRaw(fmtPrice(value, value % 1 ? 2 : 0))}
              className="ml-2 w-full min-w-0 bg-transparent font-mono text-[30px] tracking-[-0.02em] text-fg tnum outline-none placeholder:text-fg-faint focus-visible:outline-none disabled:opacity-60"
              aria-describedby="call-help"
            />
            <span className="ml-2 font-mono text-[12px] text-fg-subtle">USD</span>
          </div>

          {m.price !== null && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <QuickButton key={q.label} onClick={() => setQuick(m.price! * q.f)} disabled={phase !== "idle"}>
                  Spot {q.label}
                </QuickButton>
              ))}
              {m.consensus.formed && (
                <QuickButton onClick={() => setQuick(m.consensus.median)} disabled={phase !== "idle"}>
                  Median
                </QuickButton>
              )}
            </div>
          )}

          <dl className="mt-4 grid grid-cols-2 gap-2">
            <Readout k="vs current low" v={readout ? fmtPct(readout.vsLow) : "—"} />
            <Readout k="vs spot" v={readout ? fmtPct(readout.vsSpot) : "—"} />
            {predictionsLive && (
              <>
                <Readout k="Calls below yours" v={readout && m.consensus.count ? fmtShare(readout.below) : "—"} />
                <Readout k="Rank if low holds" v={readout ? `#${fmtInt(readout.rank)}` : "—"} accent={!!readout && readout.rank <= 10} />
              </>
            )}
          </dl>

          {readout && value !== null && m.weeklyLow !== null && value > m.weeklyLow && (
            <p className="mt-3 text-[13px] leading-snug text-fg-muted">
              Above the current low. The weekly low can only move down from here, so this call can&rsquo;t gain ground.
            </p>
          )}

          <button
            type="submit"
            disabled={!m.canSubmit || phase !== "idle"}
            className={cn(
              "mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-md text-[14px] font-semibold tracking-[0.08em] transition-[background-color,transform] duration-150 disabled:cursor-default",
              m.canSubmit
                ? "bg-accent text-accent-ink hover:bg-accent-strong active:translate-y-px disabled:translate-y-0 disabled:bg-ink-750 disabled:text-fg-muted"
                : "bg-accent/[0.08] text-accent",
            )}
          >
            {ctaLabel}
          </button>

          <p id="call-help" className="mt-3 text-center text-[13px] text-fg-muted">
            One prediction per wallet. Free to enter.
          </p>

          {error && (
            <p role="alert" className="anim-fade-up mt-3 rounded-md bg-ink-800 px-3 py-2 text-[13px] text-fg">
              {error}
            </p>
          )}

          {phase === "signing" && pendingMessage && (
            <div className="anim-fade-up mt-3 rounded-md bg-ink-800 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-fg-muted">Message to sign</span>
                <span className="text-fg-subtle">in {w.wallet?.name ?? "your wallet"}</span>
              </div>
              <pre className="whitespace-pre-wrap break-all font-mono text-[11.5px] leading-relaxed text-fg-muted">{pendingMessage}</pre>
            </div>
          )}
        </form>
      )}

      <div className="border-t border-white/[0.05] px-5 py-5">
        <RoundCountdown />
      </div>

      <div className="flex h-12 items-center justify-between border-t border-white/[0.05] px-5 text-[13px]">
        {w.status === "connected" && w.address ? (
          <>
            <span className="flex items-center gap-2 text-fg-muted">
              <span className="size-1.5 rounded-full bg-accent" />
              <span className="font-mono text-fg tnum">{shortAddr(w.address)}</span>
              <span className="text-fg-subtle">{w.wallet?.name}</span>
            </span>
            <button type="button" onClick={() => void w.disconnect()} className="text-fg-subtle transition-colors hover:text-fg">
              Disconnect
            </button>
          </>
        ) : (
          <>
            <span className="text-fg-subtle">Signature only. No transaction, no gas.</span>
            <button type="button" onClick={w.openModal} className="font-medium text-fg transition-colors hover:text-accent">
              Connect
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}

function Receipt() {
  const m = useMarket();
  const p = m.myPrediction!;
  const rank = m.ranked.find((r) => r.id === p.id)?.rank;
  return (
    <div className="anim-fade-up px-5 pb-5 pt-5">
      <div className="flex items-center gap-1.5 text-accent">
        <CheckGlyph />
        <span className="text-[13px] font-medium">Call signed and locked</span>
      </div>
      <div className="mt-3 font-mono text-[38px] leading-none tracking-[-0.03em] text-fg tnum">
        <span className="floor">{fmtUsd(p.price)}</span>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-2">
        <Readout k="Rank now" v={rank ? `#${fmtInt(rank)} of ${fmtInt(m.consensus.count)}` : "—"} accent={!!rank && rank <= 10} />
        <Readout k="Distance to low" v={m.weeklyLow !== null ? fmtUsd(Math.abs(p.price - m.weeklyLow)) : "—"} />
        <Readout k="Signed at" v={fmtClock(p.submittedAt)} />
        <Readout k="Signature" v={shortAddr(p.signature)} />
      </dl>
      <p className="mt-4 text-[13px] leading-relaxed text-fg-muted">
        Final for Round {pad3(m.round.number)}. It locks with every other call at {ROUND_CONFIG.closeLabel}; ties go to the earliest
        signature.
      </p>
    </div>
  );
}

function Readout({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="tile px-3.5 py-2.5">
      <dt className="text-[12px] text-fg-subtle">{k}</dt>
      <dd className={cn("mt-1 font-mono text-[15px] tnum", accent ? "text-accent" : "text-fg")}>{v}</dd>
    </div>
  );
}

function QuickButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-8 rounded-md bg-ink-800 px-2.5 font-mono text-[12px] text-fg-muted transition-colors hover:bg-ink-750 hover:text-fg disabled:opacity-50"
    >
      {children}
    </button>
  );
}
