import type { Candle, CandleRange, PriceSource, PriceTick } from "./types";

const WS_URL = "wss://ws-feed.exchange.coinbase.com";
const EMIT_EVERY = 1000;
const POLL_EVERY = 5000;

/**
 * Live BTC/USD from Coinbase Exchange.
 * History comes through our own API route (/api/btc/week, cached at the edge);
 * live ticks come straight from Coinbase's public WebSocket, with REST polling
 * as a fallback while the socket reconnects.
 */
export function createCoinbaseSource(): PriceSource {
  return {
    name: "Coinbase BTC-USD",

    async loadCandles(range: CandleRange, offset: 0 | 1 = 0) {
      const res = await fetch(`/api/btc/${range}${offset ? "?offset=1" : ""}`, { cache: offset ? "force-cache" : "no-store" });
      if (!res.ok) throw new Error(`candles ${res.status}`);
      const json = (await res.json()) as { interval: number; candles: Candle[] };
      return { interval: json.interval, candles: json.candles };
    },

    subscribe(onTick, onStatus) {
      let ws: WebSocket | null = null;
      let closed = false;
      let retry = 0;
      let poll: ReturnType<typeof setInterval> | null = null;
      let pending: PriceTick | null = null;

      // Coalesce bursts into one update per second, keeping the extremes.
      const flush = setInterval(() => {
        if (pending) onTick(pending);
        pending = null;
      }, EMIT_EVERY);

      const push = (p: number, t: number) => {
        if (!Number.isFinite(p) || p <= 0) return;
        pending = pending
          ? { t, p, lo: Math.min(pending.lo ?? pending.p, p), hi: Math.max(pending.hi ?? pending.p, p) }
          : { t, p, lo: p, hi: p };
      };

      const startPolling = () => {
        if (poll) return;
        poll = setInterval(async () => {
          try {
            const r = await fetch("/api/btc/ticker", { cache: "no-store" });
            if (!r.ok) return;
            const j = (await r.json()) as { t: number; p: number };
            push(j.p, j.t);
          } catch {
            /* keep polling */
          }
        }, POLL_EVERY);
      };
      const stopPolling = () => {
        if (poll) clearInterval(poll);
        poll = null;
      };

      const connect = () => {
        if (closed) return;
        try {
          ws = new WebSocket(WS_URL);
        } catch {
          startPolling();
          return;
        }
        ws.onopen = () => {
          retry = 0;
          ws?.send(JSON.stringify({ type: "subscribe", product_ids: ["BTC-USD"], channels: ["ticker"] }));
          stopPolling();
          onStatus?.("live");
        };
        ws.onmessage = (ev) => {
          try {
            const m = JSON.parse(String(ev.data)) as { type?: string; price?: string; time?: string };
            if (m.type === "ticker" && m.price) push(Number(m.price), m.time ? Date.parse(m.time) : Date.now());
          } catch {
            /* ignore malformed frames */
          }
        };
        ws.onerror = () => ws?.close();
        ws.onclose = () => {
          if (closed) return;
          onStatus?.("reconnecting");
          startPolling();
          setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
        };
      };

      startPolling();
      connect();

      return () => {
        closed = true;
        clearInterval(flush);
        stopPolling();
        ws?.close();
      };
    },
  };
}
