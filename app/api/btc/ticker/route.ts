import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Last BTC-USD trade, used while the WebSocket feed reconnects. */
export async function GET() {
  try {
    const res = await fetch("https://api.exchange.coinbase.com/products/BTC-USD/ticker", {
      headers: { "User-Agent": "bottom-terminal/1.0", Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return NextResponse.json({ error: "upstream" }, { status: 502 });
    const j = (await res.json()) as { price: string; time: string };
    return NextResponse.json(
      { p: Number(j.price), t: Date.parse(j.time) || Date.now() },
      { headers: { "Cache-Control": "public, s-maxage=2, stale-while-revalidate=5" } },
    );
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}
