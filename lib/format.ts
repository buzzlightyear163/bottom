const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MINUS = "−";

/** 52438.2 → "52,438.20" */
export function fmtPrice(n: number, decimals: 0 | 2 = 2): string {
  return (decimals === 0 ? nf0 : nf2).format(n);
}

/** 52438.2 → "$52,438.20" */
export function fmtUsd(n: number, decimals: 0 | 2 = 2): string {
  return `${n < 0 ? MINUS : ""}$${fmtPrice(Math.abs(n), decimals)}`;
}

export function fmtInt(n: number): string {
  return nf0.format(n);
}

/** −6.86% / +1.20% with a real minus sign. */
export function fmtPct(n: number, decimals = 2, signed = true): string {
  const sign = n < 0 ? MINUS : signed && n > 0 ? "+" : "";
  return `${sign}${Math.abs(n).toFixed(decimals)}%`;
}

export function fmtShare(share: number, decimals = 1): string {
  return `${(share * 100).toFixed(decimals)}%`;
}

export function fmtSol(n: number): string {
  return `${n.toFixed(2)} SOL`;
}

/** 48000 → "$48K" */
export function fmtK(n: number): string {
  const k = n / 1000;
  return `$${Number.isInteger(k) ? k : k.toFixed(1)}K`;
}

export function shortAddr(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function timeAgo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 3) return "now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const DAYS_TITLE = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const p2 = (n: number) => String(n).padStart(2, "0");

/** "MON 30" */
export function fmtDayTick(t: number): string {
  const d = new Date(t);
  return `${DAYS[d.getUTCDay()]} ${p2(d.getUTCDate())}`;
}

/** "M" */
export function fmtDayInitial(t: number): string {
  return DAYS[new Date(t).getUTCDay()][0];
}

/** "Thu 03 Dec · 14:00 UTC" */
export function fmtStamp(t: number): string {
  const d = new Date(t);
  return `${DAYS_TITLE[d.getUTCDay()]} ${p2(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} · ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} UTC`;
}

/** "Thu 14:00" */
export function fmtDayTime(t: number): string {
  const d = new Date(t);
  return `${DAYS_TITLE[d.getUTCDay()]} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}

/** "Sat" */
export function fmtWeekday(t: number): string {
  return DAYS_TITLE[new Date(t).getUTCDay()];
}

/** "18:00" */
export function fmtHM(t: number): string {
  const d = new Date(t);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}

/** "30 Nov" */
export function fmtDate(t: number): string {
  const d = new Date(t);
  return `${p2(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}`;
}

/** "11:42:08 UTC" */
export function fmtClock(t: number): string {
  const d = new Date(t);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())} UTC`;
}

/** Accepts "47,250", "$47250.5", "47 250" → 47250.5 ; returns null when not a number. */
export function parseUsd(input: string): number | null {
  const cleaned = input.replace(/[$,\s]/g, "");
  if (!cleaned || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
