export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export type RoundWindow = {
  /** Monday 00:00:00 UTC */
  start: number;
  /** Sunday 23:59:00 UTC — predictions lock and the weekly low is final. */
  close: number;
};

/** The weekly round that contains `now`. */
export function getRoundWindow(now: number): RoundWindow {
  const d = new Date(now);
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday);
  const close = start + 6 * DAY + 23 * HOUR + 59 * MIN;
  return { start, close };
}

export function splitDuration(ms: number) {
  const c = Math.max(0, ms);
  return {
    d: Math.floor(c / DAY),
    h: Math.floor((c % DAY) / HOUR),
    m: Math.floor((c % HOUR) / MIN),
    s: Math.floor((c % MIN) / SEC),
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
export const pad3 = (n: number) => String(n).padStart(3, "0");
