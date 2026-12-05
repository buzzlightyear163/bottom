import { NextResponse } from "next/server";
import { getDayWindow } from "@/lib/rounds";

export const dynamic = "force-dynamic";

const CANDLES = "https://api.exchange.coinbase.com/products/BTC-USD/candles";
const DAY = 86_400_000;

/**
 * 5-minute BTC-USD candles for a UTC day (max 288 per request).
 * ?offset=0 (default): today, 00:00 UTC → now. ?offset=1: yesterday, complete.
 * The last candle's close of a complete day is the day's 00:00 UTC close.
 */
export async function GET(req: Request) {
  const offset = new URL(req.url).searchParams.get("offset") === "1" ? 1 : 0;
  const now = Date.now();
  const today = getDayWindow(now);
  const start = today.start - offset * DAY;
  const end = offset ? today.start : now;
  const qs = new URLSearchParams({
    granularity: "300",
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
  });

  try {
    const res = await fetch(`${CANDLES}?${qs}`, {
      headers: { "User-Agent": "bottom-terminal/1.0", Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });
    const rows = (await res.json()) as Array<[number, number, number, number, number, number]>;
    const candles = rows
      .map(([time, low, high, open, close]) => ({ t: time * 1000, o: open, h: high, l: low, c: close }))
      .filter((c) => c.t >= start && c.t < end)
      .sort((a, b) => a.t - b.t);
    return NextResponse.json(
      { source: "Coinbase BTC-USD", interval: 300_000, start, end, candles },
      { headers: { "Cache-Control": offset ? "public, s-maxage=3600" : "public, s-maxage=30, stale-while-revalidate=60" } },
    );
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}
