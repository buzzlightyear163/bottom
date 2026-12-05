"use client";

import { useId, useState, type PointerEvent } from "react";
import type { PricePoint } from "@/lib/data/types";
import { useElementSize } from "@/lib/hooks/useElementSize";
import type { Bin } from "@/lib/predictions/stats";
import { DAY, HOUR, splitDuration } from "@/lib/round";
import { fmtDayInitial, fmtDayTick, fmtInt, fmtK, fmtPrice, fmtShare, fmtStamp } from "@/lib/format";
import { heat, T } from "@/lib/theme";

export type MarkerKind = "price" | "low" | "high" | "open" | "median" | "you" | "draft";
export type ChartMarker = { kind: MarkerKind; value: number; name: string };

type Props = {
  status: "loading" | "live" | "reconnecting" | "offline";
  series: PricePoint[];
  /** Chart x-range. */
  start: number;
  close: number;
  /** "days": seven day columns (weekly). "hours": 3-hour ticks (daily). */
  axis?: "days" | "hours";
  /** Inner lock time (daily calls lock before the close). */
  lockAt?: number;
  /** Label at the right edge of the plot. */
  endLabel?: string;
  now: number;
  low: number | null;
  lowAt: number;
  high: number | null;
  highAt: number;
  yMin: number;
  yMax: number;
  major: number;
  binSize: number;
  bins: Bin[];
  binMax: number;
  peak: number;
  below: number;
  total: number;
  crowded: { lo: number; hi: number } | null;
  markers: ChartMarker[];
  showHeat: boolean;
  showProfile: boolean;
  heatLabel?: string;
  /** Message drawn in place of the heatmap when there are no calls yet. */
  emptyHeat?: { title: string; body: string } | null;
};

const TAG_H = 20;

const STYLE: Record<
  MarkerKind | "peak",
  { line: string; dash?: string; width: number; opacity: number; fill: string; stroke: string; text: string; name: string; weight: number }
> = {
  price: { line: T.fg, dash: "1 3", width: 1, opacity: 0.7, fill: T.fg, stroke: T.fg, text: T.page, name: T.fg, weight: 600 },
  low: { line: T.fg, dash: "5 3", width: 1, opacity: 0.55, fill: T.raised, stroke: T.muted, text: T.fg, name: T.muted, weight: 500 },
  high: { line: T.subtle, dash: "3 4", width: 1, opacity: 0.6, fill: T.panel, stroke: T.lineStrong, text: T.muted, name: T.subtle, weight: 500 },
  open: { line: T.muted, dash: "5 3", width: 1, opacity: 0.6, fill: T.raised, stroke: T.muted, text: T.fg, name: T.muted, weight: 500 },
  median: { line: T.accentPale, dash: "2 4", width: 1, opacity: 0.8, fill: T.panel, stroke: T.accent, text: T.accentStrong, name: T.accentStrong, weight: 500 },
  you: { line: T.accent, width: 1.5, opacity: 1, fill: T.accent, stroke: T.accent, text: T.accentInk, name: T.accent, weight: 600 },
  draft: { line: T.accent, dash: "6 3", width: 1.5, opacity: 1, fill: "#17271f", stroke: T.accent, text: T.accentStrong, name: T.accent, weight: 600 },
  peak: { line: T.accentPale, width: 1, opacity: 1, fill: T.panel, stroke: T.accent, text: T.accentPale, name: T.accentPale, weight: 600 },
};

/** Pushes labels apart so none overlap, keeping them inside [min, max]. */
function spread<I extends { y: number }>(items: I[], gap: number, min: number, max: number): I[] {
  const s = items.map((i) => ({ ...i, y: Math.min(max, Math.max(min, i.y)) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < s.length; i++) if (s[i].y - s[i - 1].y < gap) s[i].y = s[i - 1].y + gap;
  if (s.length && s[s.length - 1].y > max) {
    s[s.length - 1].y = max;
    for (let i = s.length - 2; i >= 0; i--) if (s[i + 1].y - s[i].y < gap) s[i].y = s[i + 1].y - gap;
  }
  return s;
}

/**
 * BOTTOM's signature view: this week's BTC path, with every signed call laid
 * across the price axis as a heat field that deepens toward the open part of
 * the round, plus a volume-profile column of call counts. Pure SVG.
 */
export function PriceChart(props: Props) {
  const {
    status,
    series,
    start,
    close,
    now,
    low,
    lowAt,
    high,
    highAt,
    yMin,
    yMax,
    major,
    binSize,
    bins,
    binMax,
    peak,
    below,
    total,
    crowded,
    markers,
    showHeat,
    showProfile,
    emptyHeat,
    heatLabel = "PREDICTION HEATMAP",
    axis = "days",
    lockAt,
    endLabel = "LOCK",
  } = props;
  const [ref, { width: W, height: H }] = useElementSize<HTMLDivElement>();
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const compact = W < 640;
  const axisW = compact ? 60 : 84;
  const profileW = showProfile ? (compact ? 44 : 116) : 0;
  const padT = 34;
  const padB = 30;
  const x0 = compact ? 10 : 20;
  const x1 = Math.max(x0 + 10, W - axisW - profileW);
  const yTop = padT;
  const yBot = Math.max(yTop + 10, H - padB);

  const xOf = (t: number) => x0 + ((t - start) / (close - start)) * (x1 - x0);
  const yOf = (p: number) => yBot - ((p - yMin) / (yMax - yMin)) * (yBot - yTop);
  const pOf = (y: number) => yMin + ((yBot - y) / (yBot - yTop)) * (yMax - yMin);

  const hasSeries = series.length > 1;
  const last = hasSeries ? series[series.length - 1] : null;
  const xLast = last ? xOf(last.t) : x0;
  const xNow = Math.min(x1, xOf(now));
  const left = splitDuration(close - now);
  const hasHeat = showHeat && total > 0;

  let path = "";
  if (hasSeries) for (let i = 0; i < series.length; i++) path += `${i ? "L" : "M"}${xOf(series[i].t).toFixed(1)} ${yOf(series[i].p).toFixed(1)}`;

  // ---- hover --------------------------------------------------------------
  let hv: { y: number; price: number; binIndex: number; bin?: Bin; pt: PricePoint | null } | null = null;
  if (hover && W > 0 && hover.y >= yTop && hover.y <= yBot && hover.x >= x0 && hover.x <= x1 + profileW) {
    const price = pOf(hover.y);
    const binIndex = Math.floor((price - yMin) / binSize);
    let pt: PricePoint | null = null;
    if (hasSeries && hover.x <= Math.min(x1, xLast + 3)) {
      const t = start + ((hover.x - x0) / (x1 - x0)) * (close - start);
      let lo = 0;
      let hi = series.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (series[mid].t < t) lo = mid + 1;
        else hi = mid;
      }
      pt = lo > 0 && Math.abs(series[lo - 1].t - t) < Math.abs(series[lo].t - t) ? series[lo - 1] : series[lo];
    }
    hv = { y: hover.y, price, binIndex, bin: bins[binIndex], pt };
  }
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover({ x: e.clientX - r.left, y: e.clientY - r.top });
  };

  // ---- labels -------------------------------------------------------------
  const peakBin = hasHeat && peak >= 0 ? bins[peak] : null;
  const visibleMarkers = markers.filter((m) => m.value >= yMin && m.value <= yMax);
  const tags = spread(
    visibleMarkers.map((m) => ({ ...m, y: yOf(m.value) })),
    TAG_H + 2,
    yTop + TAG_H / 2,
    yBot - TAG_H / 2,
  );
  const nameItems: Array<{ kind: MarkerKind | "peak"; name: string; y: number }> = visibleMarkers.map((m) => ({
    kind: m.kind,
    name: m.name,
    y: yOf(m.value),
  }));
  if (peakBin) nameItems.push({ kind: "peak", name: `PEAK ${fmtShare(peakBin.count / total)}`, y: yOf((peakBin.lo + peakBin.hi) / 2) });
  const names = spread(nameItems, 16, yTop + 9, yBot - 9);
  const tagX = W - axisW + 5;
  const tagW = axisW - 7;

  const levels: number[] = [];
  const minor = major / 2;
  for (let p = Math.ceil(yMin / minor) * minor; p <= yMax; p += minor) levels.push(p);

  const tooltipW = 220;
  const tipLeft = hover ? (hover.x + 18 + tooltipW > W ? hover.x - 18 - tooltipW : hover.x + 18) : 0;
  const tipTop = hover ? Math.min(Math.max(hover.y - 48, 4), H - 136) : 0;

  return (
    <div ref={ref} className="relative h-full w-full touch-pan-y select-none">
      {W > 0 && H > 0 && (
        <svg
          width={W}
          height={H}
          className="absolute inset-0 block"
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`BTC price ${axis === "hours" ? "today" : "this week"} with the distribution of signed predictions across price levels`}
        >
          <defs>
            <pattern id={`${uid}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="7" stroke="#ffffff" strokeOpacity="0.035" strokeWidth="1" />
            </pattern>
            {/* Heat deepens from the past toward the open part of the round. */}
            <linearGradient id={`${uid}-fade`} gradientUnits="userSpaceOnUse" x1={x0} y1="0" x2={Math.max(x0 + 1, xNow)} y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
              <stop offset="0.7" stopColor="#fff" stopOpacity="0.72" />
              <stop offset="1" stopColor="#fff" stopOpacity="1" />
            </linearGradient>
            <mask id={`${uid}-mask`} maskUnits="userSpaceOnUse" x={x0} y={yTop} width={x1 - x0} height={yBot - yTop}>
              <rect x={x0} y={yTop} width={Math.max(0, xNow - x0)} height={yBot - yTop} fill={`url(#${uid}-fade)`} />
              <rect x={xNow} y={yTop} width={Math.max(0, x1 - xNow)} height={yBot - yTop} fill="#fff" />
            </mask>
            <clipPath id={`${uid}-plot`}>
              <rect x={x0} y={yTop} width={x1 - x0} height={yBot - yTop} />
            </clipPath>
          </defs>

          <rect x={0} y={0} width={W} height={H} fill="transparent" />

          {/* price grid */}
          {hasSeries && levels.map((p) => {
            const y = yOf(p);
            const isMajor = Math.abs(p / major - Math.round(p / major)) < 1e-6;
            return (
              <g key={p}>
                <line x1={x0} x2={x1 + profileW} y1={y} y2={y} stroke={T.line} strokeOpacity={isMajor ? 1 : 0.45} />
                {isMajor && !tags.some((t) => Math.abs(t.y - y) < TAG_H / 2 + 5) && (
                  <text x={W - axisW + 12} y={y + 4} fill={T.subtle} fontSize={compact ? 10.5 : 12} fontFamily={T.mono}>
                    {fmtK(p)}
                  </text>
                )}
              </g>
            );
          })}

          {/* time axis */}
          {axis === "days"
            ? Array.from({ length: 7 }, (_, i) => {
                const ta = start + i * DAY;
                const tb = Math.min(close, ta + DAY);
                const xa = xOf(ta);
                const xb = xOf(tb);
                const today = now >= ta && now < ta + DAY;
                return (
                  <g key={i}>
                    {i > 0 && <line x1={xa} x2={xa} y1={yTop} y2={yBot} stroke={T.line} strokeOpacity={0.8} />}
                    <text
                      x={(xa + xb) / 2}
                      y={H - 10}
                      textAnchor="middle"
                      fill={today ? T.fg : T.subtle}
                      fontSize={11}
                      fontFamily={T.mono}
                      letterSpacing="0.06em"
                    >
                      {compact ? fmtDayInitial(ta) : fmtDayTick(ta)}
                    </text>
                  </g>
                );
              })
            : Array.from({ length: 9 }, (_, i) => {
                const t = start + i * 3 * HOUR;
                const x = xOf(t);
                const label = `${String(i * 3).padStart(2, "0")}${compact ? "" : ":00"}`;
                const anchor = i === 0 ? "start" : i === 8 ? "end" : "middle";
                return (
                  <g key={i}>
                    {i > 0 && i < 8 && <line x1={x} x2={x} y1={yTop} y2={yBot} stroke={T.line} strokeOpacity={0.8} />}
                    {(!compact || i % 2 === 0) && (
                      <text x={x} y={H - 10} textAnchor={anchor} fill={T.subtle} fontSize={11} fontFamily={T.mono} letterSpacing="0.04em">
                        {i === 8 ? (compact ? "24" : "24:00") : label}
                      </text>
                    )}
                  </g>
                );
              })}

          {/* open part of the round */}
          {xNow < x1 - 1 && <rect x={xNow} y={yTop} width={x1 - xNow} height={yBot - yTop} fill={`url(#${uid}-hatch)`} />}

          {/* ---- the heatmap ---- */}
          {hasHeat && (
            <g mask={`url(#${uid}-mask)`}>
              {bins.map((b, i) => {
                if (!b.count) return null;
                const ya = yOf(b.hi);
                const yb = yOf(b.lo);
                const k = 0.1 + 0.9 * Math.pow(b.count / binMax, 0.85);
                const active = hv?.binIndex === i;
                return (
                  <rect
                    key={b.lo}
                    x={x0}
                    y={ya + 0.5}
                    width={x1 - x0}
                    height={Math.max(0.5, yb - ya - 1.25)}
                    fill={heat(active ? Math.min(1, k + 0.15) : k)}
                    opacity={active ? 0.95 : 0.8}
                  />
                );
              })}
              {peakBin && (
                <>
                  <line x1={x0} x2={x1} y1={yOf(peakBin.hi) + 0.5} y2={yOf(peakBin.hi) + 0.5} stroke={T.accentStrong} strokeOpacity={0.35} />
                  <line x1={x0} x2={x1} y1={yOf(peakBin.lo) - 0.75} y2={yOf(peakBin.lo) - 0.75} stroke={T.accentStrong} strokeOpacity={0.35} />
                </>
              )}
            </g>
          )}

          {/* empty heatmap */}
          {showHeat && total === 0 && emptyHeat && hasSeries && (
            <g>
              <text
                x={(x0 + x1) / 2}
                y={yOf(yMin + (yMax - yMin) * 0.3) - 6}
                textAnchor="middle"
                fill={T.muted}
                fontSize={13}
                fontWeight={500}
                fontFamily="var(--font-sans)"
              >
                {emptyHeat.title}
              </text>
              <text
                x={(x0 + x1) / 2}
                y={yOf(yMin + (yMax - yMin) * 0.3) + 14}
                textAnchor="middle"
                fill={T.subtle}
                fontSize={12}
                fontFamily="var(--font-sans)"
              >
                {emptyHeat.body}
              </text>
            </g>
          )}

          {/* timeline labels */}
          {xNow < x1 - 1 && (
            <g>
              <line x1={xNow} x2={xNow} y1={yTop - 6} y2={yBot} stroke={T.fg} strokeOpacity={0.35} strokeDasharray="2 3" />
              <text x={xNow} y={yTop - 13} textAnchor="middle" fill={T.fg} fontSize={10.5} fontFamily={T.mono} letterSpacing="0.08em">
                NOW
              </text>
              {x1 - xNow > 200 && lockAt === undefined && (
                <text
                  x={(xNow + x1) / 2}
                  y={yTop - 13}
                  textAnchor="middle"
                  fill={T.subtle}
                  fontSize={10.5}
                  fontFamily={T.mono}
                  letterSpacing="0.08em"
                >
                  {left.d > 0 ? `${left.d}D ${left.h}H LEFT` : `${left.h}H ${left.m}M LEFT`}
                </text>
              )}
            </g>
          )}
          {x1 - xNow > 56 && (
            <text x={x1 - 2} y={yTop - 13} textAnchor="end" fill={T.subtle} fontSize={10.5} fontFamily={T.mono} letterSpacing="0.08em">
              {endLabel}
            </text>
          )}
          {lockAt !== undefined && lockAt > start && lockAt < close && (
            <g>
              <line x1={xOf(lockAt)} x2={xOf(lockAt)} y1={yTop - 6} y2={yBot} stroke={T.accent} strokeOpacity={0.7} strokeDasharray="4 3" />
              {Math.abs(xOf(lockAt) - xNow) > 70 && (
                <text x={xOf(lockAt)} y={yTop - 13} textAnchor="middle" fill={T.accent} fontSize={10.5} fontFamily={T.mono} letterSpacing="0.08em">
                  {compact ? "LOCK" : "CALLS LOCK"}
                </text>
              )}
            </g>
          )}
          {hasHeat && !compact && xNow - x0 > 260 && (
            <text x={x0} y={yTop - 13} fill={T.accent} fontSize={10.5} fontFamily={T.mono} letterSpacing="0.08em">
              {heatLabel}
            </text>
          )}

          {/* marker lines */}
          <g clipPath={`url(#${uid}-plot)`}>
            {visibleMarkers.map((m) => {
              const s = STYLE[m.kind];
              const y = yOf(m.value);
              return (
                <line
                  key={m.kind}
                  x1={m.kind === "price" ? xLast : x0}
                  x2={x1}
                  y1={y}
                  y2={y}
                  stroke={s.line}
                  strokeOpacity={s.opacity}
                  strokeWidth={s.width}
                  strokeDasharray={s.dash}
                />
              );
            })}
          </g>

          {/* price path with a dark halo so it reads over the heat */}
          {hasSeries && (
            <>
              <path d={path} fill="none" stroke={T.panel} strokeOpacity={0.85} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
              <path d={path} fill="none" stroke={T.fg} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
              {high !== null && <circle cx={xOf(highAt)} cy={yOf(high)} r={2.75} fill={T.panel} stroke={T.subtle} strokeWidth={1.25} />}
              {low !== null && <circle cx={xOf(lowAt)} cy={yOf(low)} r={4} fill={T.panel} stroke={T.fg} strokeWidth={1.5} />}
              {last && (
                <>
                  <circle className="anim-ping" cx={xLast} cy={yOf(last.p)} r={3.25} fill={T.fg} />
                  <circle cx={xLast} cy={yOf(last.p)} r={3.25} fill={T.fg} />
                </>
              )}
            </>
          )}

          {/* profile column */}
          {showProfile && (
            <g>
              <rect x={x1} y={yTop} width={profileW} height={yBot - yTop} fill={T.page} fillOpacity={0.35} />
              <line x1={x1} x2={x1} y1={yTop} y2={yBot} stroke={T.lineStrong} />
              <text x={x1 + 10} y={yTop - 13} fill={T.subtle} fontSize={10.5} fontFamily={T.mono} letterSpacing="0.08em">
                {compact ? "N" : "CALLS"}
              </text>
              {bins.map((b, i) => {
                if (!b.count) return null;
                const ya = yOf(b.hi);
                const yb = yOf(b.lo);
                const ratio = b.count / binMax;
                const w = Math.max(1.5, ratio * (profileW - 18));
                const inCrowd = crowded && b.lo >= crowded.lo && b.hi <= crowded.hi;
                const active = hv?.binIndex === i;
                return (
                  <rect
                    key={b.lo}
                    x={x1 + 8}
                    y={ya + 1}
                    width={w}
                    height={Math.max(0.5, yb - ya - 2)}
                    rx={1}
                    fill={active ? T.fg : inCrowd || i === peak ? heat(0.85 + 0.15 * ratio) : heat(0.25 + 0.5 * ratio)}
                  />
                );
              })}
            </g>
          )}

          <line x1={x0} x2={x1 + profileW} y1={yBot} y2={yBot} stroke={T.lineStrong} />

          {below > 0 && (
            <text x={x0 + 8} y={yBot - 9} fill={T.subtle} fontSize={11} fontFamily={T.mono}>
              {`${fmtInt(below)} calls below ${fmtK(yMin)}`}
            </text>
          )}

          {/* inline marker names */}
          {!compact &&
            names.map((m) => {
              const s = STYLE[m.kind];
              const w = m.name.length * 6.6 + 12;
              return (
                <g key={m.kind}>
                  <rect x={x1 - 10 - w} y={m.y - 8.5} width={w} height={17} rx={3} fill={T.panel} fillOpacity={0.94} />
                  <text
                    x={x1 - 16}
                    y={m.y + 3.75}
                    textAnchor="end"
                    fill={s.name}
                    fontSize={10.5}
                    fontWeight={m.kind === "peak" || m.kind === "you" ? 600 : 500}
                    fontFamily={T.mono}
                    letterSpacing="0.06em"
                  >
                    {m.name}
                  </text>
                </g>
              );
            })}

          {/* axis tags */}
          {tags.map((m) => {
            const s = STYLE[m.kind];
            const label = compact || m.kind === "median" || m.kind === "you" || m.kind === "draft" ? fmtPrice(m.value, 0) : fmtPrice(m.value, 2);
            return (
              <g key={m.kind}>
                <path
                  d={`M${tagX - 5} ${m.y} L${tagX} ${m.y - TAG_H / 2} H${tagX + tagW} V${m.y + TAG_H / 2} H${tagX} Z`}
                  fill={s.fill}
                  stroke={s.stroke}
                  strokeWidth={1}
                  strokeLinejoin="round"
                />
                <text x={tagX + 6} y={m.y + 4} fill={s.text} fontSize={compact ? 10.5 : 11.5} fontWeight={s.weight} fontFamily={T.mono}>
                  {label}
                </text>
              </g>
            );
          })}

          {/* crosshair */}
          {hv && (
            <g pointerEvents="none">
              <line x1={x0} x2={x1 + profileW} y1={hv.y} y2={hv.y} stroke={T.fg} strokeOpacity={0.3} strokeDasharray="3 3" />
              {hv.pt && (
                <>
                  <line x1={xOf(hv.pt.t)} x2={xOf(hv.pt.t)} y1={yTop} y2={yBot} stroke={T.fg} strokeOpacity={0.3} strokeDasharray="3 3" />
                  <circle cx={xOf(hv.pt.t)} cy={yOf(hv.pt.p)} r={4} fill={T.fg} stroke={T.panel} strokeWidth={2} />
                </>
              )}
              <path
                d={`M${tagX - 5} ${hv.y} L${tagX} ${hv.y - TAG_H / 2} H${tagX + tagW} V${hv.y + TAG_H / 2} H${tagX} Z`}
                fill={T.lineStrong}
              />
              <text x={tagX + 6} y={hv.y + 4} fill={T.fg} fontSize={compact ? 10.5 : 11.5} fontFamily={T.mono}>
                {fmtPrice(hv.price, 0)}
              </text>
            </g>
          )}
        </svg>
      )}

      {/* loading / offline */}
      {!hasSeries && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-[14px] font-medium text-fg">{status === "loading" ? "Loading BTC/USD" : "BTC/USD feed unavailable"}</p>
            <p className="mt-1 text-[13px] text-fg-subtle">{status === "loading" ? (axis === "hours" ? "Today, in 5-minute candles." : "This week, hour by hour.") : "Retrying automatically."}</p>
          </div>
        </div>
      )}

      {hv && hover && (hv.pt || hv.bin) && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-ink-800/95 px-3.5 py-3 shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur-sm"
          style={{ left: tipLeft, top: tipTop, width: tooltipW }}
        >
          {hv.pt && (
            <>
              <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-fg-subtle">{fmtStamp(hv.pt.t)}</div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="text-[13px] text-fg-muted">BTC/USD</span>
                <span className="font-mono text-[14px] text-fg tnum">{fmtPrice(hv.pt.p)}</span>
              </div>
            </>
          )}
          {hv.pt && hv.bin && <div className="my-2.5 h-px bg-white/[0.07]" />}
          {hv.bin && (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] text-fg-muted">Level</span>
                <span className="font-mono text-[13px] text-fg tnum">
                  ${fmtInt(hv.bin.lo)}–{fmtInt(hv.bin.hi)}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-[13px] text-fg-muted">Calls here</span>
                <span className="font-mono text-[13px] text-accent tnum">
                  {total ? `${fmtInt(hv.bin.count)} · ${fmtShare(hv.bin.count / total)}` : "None yet"}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
