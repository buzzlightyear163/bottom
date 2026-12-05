"use client";

import { useId, useState, type PointerEvent } from "react";
import { useElementSize } from "@/lib/hooks/useElementSize";
import type { Bin } from "@/lib/predictions/stats";
import { fmtInt, fmtK, fmtShare } from "@/lib/format";
import { heat, T } from "@/lib/theme";

export type DistMarker = { key: string; value: number; label: string; tone: "fg" | "muted" | "subtle" | "accent" | "solid" };

const TONE: Record<DistMarker["tone"], { stroke: string; dash?: string; text: string }> = {
  fg: { stroke: T.fg, dash: "2 3", text: T.fg },
  muted: { stroke: T.muted, dash: "5 3", text: T.muted },
  subtle: { stroke: T.subtle, dash: "3 3", text: T.subtle },
  accent: { stroke: T.accentPale, dash: "2 4", text: T.accentStrong },
  solid: { stroke: T.accent, text: T.accent },
};

/** Histogram of predictions across price, with the crowded range and the bearish tail called out. */
export function DistributionChart({
  bins,
  binMax,
  total,
  min,
  max,
  tick,
  tailBelow,
  crowded,
  markers,
  cumulative,
  tailLabel,
}: {
  bins: Bin[];
  binMax: number;
  total: number;
  min: number;
  max: number;
  tick: number;
  tailBelow: number;
  crowded: { lo: number; hi: number };
  markers: DistMarker[];
  cumulative: (price: number) => number;
  tailLabel?: string;
}) {
  const [ref, { width: W, height: H }] = useElementSize<HTMLDivElement>();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState(0);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const compact = W < 560;
  const padL = 18;
  const padR = 18;
  const yTop = 44;
  const yBot = Math.max(yTop + 10, H - 26);
  const xOf = (p: number) => padL + ((p - min) / (max - min)) * (W - padL - padR);
  const gap = compact ? 1 : 2;
  const step = bins[0] ? bins[0].hi - bins[0].lo : 1;

  const rowsEnd: number[] = [];
  const placed = markers
    .filter((mk) => mk.value >= min && mk.value <= max)
    .map((mk) => ({ ...mk, x: xOf(mk.value) }))
    .sort((a, b) => a.x - b.x)
    .map((mk) => {
      const w = mk.label.length * 6.8 + 6;
      const startX = Math.min(Math.max(mk.x - w / 2, 0), W - w);
      let row = rowsEnd.findIndex((end) => startX > end + 6);
      if (row === -1) {
        row = rowsEnd.length;
        rowsEnd.push(0);
      }
      rowsEnd[row] = startX + w;
      return { ...mk, row, labelX: startX + w / 2 };
    });

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const price = min + ((x - padL) / (W - padL - padR)) * (max - min);
    const i = Math.floor((price - min) / step);
    setHoverIndex(i >= 0 && i < bins.length ? i : null);
    setHoverX(x);
  };

  const hb = hoverIndex !== null ? bins[hoverIndex] : null;
  const tipW = 210;
  const tipLeft = Math.min(Math.max(hoverX - tipW / 2, 0), Math.max(0, W - tipW));

  const ticks: number[] = [];
  const tickStep = compact ? tick * 2 : tick;
  for (let p = Math.ceil(min / tickStep) * tickStep; p <= max; p += tickStep) ticks.push(p);

  return (
    <div ref={ref} className="relative h-full w-full select-none">
      {W > 0 && H > 0 && (
        <svg
          width={W}
          height={H}
          className="absolute inset-0 block"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHoverIndex(null)}
          role="img"
          aria-label={tailLabel ? "Histogram of predicted daily closes" : "Histogram of predicted weekly lows"}
        >
          <defs>
            <pattern id={`${uid}-hatch`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" strokeOpacity="0.04" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="transparent" />

          {tailBelow > min && (
            <>
              <rect x={xOf(min)} y={yTop} width={xOf(tailBelow) - xOf(min)} height={yBot - yTop} fill={`url(#${uid}-hatch)`} />
              <text x={xOf(min) + 8} y={yTop + 16} fill={T.subtle} fontSize={11} fontFamily={T.mono} letterSpacing="0.06em">
                {compact ? "TAIL" : (tailLabel ?? `BEARISH TAIL < ${fmtK(tailBelow)}`)}
              </text>
            </>
          )}

          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={W} y1={yBot - f * (yBot - yTop)} y2={yBot - f * (yBot - yTop)} stroke={T.line} strokeOpacity={0.7} />
          ))}

          {bins.map((b, i) => {
            const xa = xOf(b.lo) + gap / 2;
            const w = Math.max(1, xOf(b.hi) - xOf(b.lo) - gap);
            const ratio = b.count / binMax;
            const h = ratio * (yBot - yTop);
            const inCrowd = b.lo >= crowded.lo && b.hi <= crowded.hi;
            const tail = b.hi <= tailBelow;
            const active = hoverIndex === i;
            return (
              <rect
                key={b.lo}
                x={xa}
                y={yBot - h}
                width={w}
                height={Math.max(0, h)}
                rx={1.5}
                fill={active ? T.fg : inCrowd ? heat(0.78 + 0.22 * ratio) : tail ? "#29313a" : "#353e48"}
              />
            );
          })}

          <line x1={xOf(crowded.lo)} x2={xOf(crowded.hi)} y1={yBot + 1.5} y2={yBot + 1.5} stroke={T.accent} strokeWidth={3} strokeLinecap="round" />
          <line x1={0} x2={W} y1={yBot} y2={yBot} stroke={T.lineStrong} />

          {ticks.map((p) => (
            <text key={p} x={xOf(p)} y={H - 7} textAnchor="middle" fill={T.subtle} fontSize={11} fontFamily={T.mono}>
              {fmtK(p)}
            </text>
          ))}

          {placed.map((mk) => {
            const tone = TONE[mk.tone];
            const ly = 12 + mk.row * 14;
            return (
              <g key={mk.key}>
                <line
                  x1={mk.x}
                  x2={mk.x}
                  y1={ly + 5}
                  y2={yBot}
                  stroke={tone.stroke}
                  strokeOpacity={0.85}
                  strokeWidth={mk.tone === "solid" ? 1.75 : 1}
                  strokeDasharray={tone.dash}
                />
                <text x={mk.labelX} y={ly} textAnchor="middle" fill={tone.text} fontSize={10.5} fontFamily={T.mono} letterSpacing="0.06em">
                  {mk.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {hb && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-lg bg-ink-800/95 px-3.5 py-2.5 shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_16px_40px_rgba(0,0,0,0.55)]"
          style={{ left: tipLeft, width: tipW }}
        >
          <div className="font-mono text-[13px] text-fg tnum">
            ${fmtInt(hb.lo)} – ${fmtInt(hb.hi)}
          </div>
          <div className="mt-1 flex justify-between text-[13px]">
            <span className="text-fg-muted">Calls</span>
            <span className="font-mono text-accent tnum">
              {fmtInt(hb.count)} · {fmtShare(total ? hb.count / total : 0)}
            </span>
          </div>
          <div className="mt-0.5 flex justify-between text-[13px]">
            <span className="text-fg-muted">Below this level</span>
            <span className="font-mono text-fg tnum">{fmtShare(cumulative(hb.lo))}</span>
          </div>
        </div>
      )}
    </div>
  );
}
