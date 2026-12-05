import { DAILY_LOCK_HOUR_UTC, ROUND_CONFIG } from "./config";
import { fmtDate, fmtWeekday } from "./format";
import { DAY, getRoundWindow, HOUR, pad2, pad3 } from "./round";

export type RoundKind = "daily" | "weekly";

/** Identifies one round, e.g. { kind: "daily", id: "d-2026-12-05" }. */
export type RoundRef = { kind: RoundKind; id: string };

export type RoundInfo = RoundRef & {
  /** "Round 001" / "Sat 05 Dec" */
  label: string;
  /** The market question. */
  question: string;
  /** What the round settles on. */
  target: "low" | "close";
  /** Calls open. */
  start: number;
  /** Calls lock. */
  lock: number;
  /** Outcome is final (weekly: the week's low; daily: the 00:00 UTC close). */
  settle: number;
  lockLabel: string;
  settleLabel: string;
};

const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);

export function getDayWindow(now: number) {
  const d = new Date(now);
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return { start, end: start + DAY };
}

export function weeklyRound(now: number): RoundInfo {
  const { start, close } = getRoundWindow(now);
  return {
    kind: "weekly",
    id: `w-${isoDay(start)}`,
    label: `Round ${pad3(ROUND_CONFIG.number)}`,
    question: "Where does Bitcoin bottom this week?",
    target: "low",
    start,
    lock: close,
    settle: close,
    lockLabel: ROUND_CONFIG.closeLabel,
    settleLabel: ROUND_CONFIG.closeLabel,
  };
}

export function dailyRound(now: number): RoundInfo {
  const { start, end } = getDayWindow(now);
  return {
    kind: "daily",
    id: `d-${isoDay(start)}`,
    label: `${fmtWeekday(start)} ${fmtDate(start)}`,
    question: "Where does BTC close today?",
    target: "close",
    start,
    lock: start + DAILY_LOCK_HOUR_UTC * HOUR,
    settle: end,
    lockLabel: `${pad2(DAILY_LOCK_HOUR_UTC)}:00 UTC`,
    settleLabel: "00:00 UTC",
  };
}
