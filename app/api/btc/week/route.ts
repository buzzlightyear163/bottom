import { NextResponse } from "next/server";
import { getRoundWindow } from "@/lib/round";

export const dynamic = "force-dynamic";

const CANDLES = "https://api.exchange.coinbase.com/products/BTC-USD/candles";

/** Hourly BTC-USD candles for the current round window (Mon 00:00 UTC → now). */
export async function GET() {
  const now = Date.now();
  const { start } = getRoundWindow(now);
  const qs = new URLSearchParams({
    granularity: "3600",
    start: new Date(start).toISOString(),
    end: new Date(now).toISOString(),
  });

  try {
    const res = await fetch(`${CANDLES}?${qs}`, {
      headers: { "User-Agent": "bottom-terminal/1.0", Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });

    // Coinbase rows: [time, low, high, open, close, volume], newest first.
    const rows = (await res.json()) as Array<[number, number, number, number, number, number]>;
    const candles = rows
      .map(([time, low, high, open, close]) => ({ t: time * 1000, o: open, h: high, l: low, c: close }))
      .filter((c) => c.t >= start)
      .sort((a, b) => a.t - b.t);

    return NextResponse.json(
      { source: "Coinbase BTC-USD", interval: 3_600_000, start, candles },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}
