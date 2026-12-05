import type { Prediction } from "../predictions/types";
import { DAY, getRoundWindow, HOUR, MIN } from "../round";
import { niceStep } from "../scale";
import type { Candle, PredictionSource, PriceSource, RoundSource, SettledRound } from "./types";

/**
 * DEMO DATA — used only while CONFIG.demoUntilLaunch is true.
 *
 * Keeps the terminal alive before launch: a simulated crowd of calls, an
 * accruing prize pool and an example settled round. Everything is scaled to
 * the REAL BTC price (the crowd is built around the live weekly low), and the
 * UI labels every demo section. Submissions stay closed in demo mode.
 */

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(r: Rng): number {
  let u = 0;
  let v = 0;
  while (!u) u = r();
  while (!v) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const base58 = (r: Rng, n: number) => Array.from({ length: n }, () => B58[Math.floor(r() * 58)]).join("");

/** Crowd shape as multiples of the current weekly low. */
const CROWD = {
  main: { w: 0.45, mu: 0.896, sd: 0.021 },
  shallow: { w: 0.3, mu: 0.985, sd: 0.022 },
  tail: { w: 0.135, mu: 0.726, sd: 0.033 },
  uniform: { lo: 0.753, hi: 1.004 },
  min: 0.59,
  max: 1.03,
};

function sampleCall(r: Rng, low: number): number {
  const x = r();
  let m: number;
  if (x < CROWD.main.w) m = CROWD.main.mu + gaussian(r) * CROWD.main.sd;
  else if (x < CROWD.main.w + CROWD.shallow.w) m = CROWD.shallow.mu + gaussian(r) * CROWD.shallow.sd;
  else if (x < CROWD.main.w + CROWD.shallow.w + CROWD.tail.w) m = CROWD.tail.mu + gaussian(r) * CROWD.tail.sd;
  else m = CROWD.uniform.lo + r() * (CROWD.uniform.hi - CROWD.uniform.lo);
  m = Math.max(CROWD.min, Math.min(CROWD.max, m));
  let p = low * m;
  // People like round numbers.
  const big = niceStep(low / 50);
  const s = r();
  if (s < 0.18) p = Math.round(p / big) * big;
  else if (s < 0.42) p = Math.round(p / (big / 4)) * (big / 4);
  else p = Math.round(p);
  return p;
}

const wallet = (r: Rng) => base58(r, 44);
const signature = (r: Rng) => base58(r, 88);

function elapsedShare(now: number) {
  const { start, close } = getRoundWindow(now);
  return Math.min(1, Math.max(0.02, (now - start) / (close - start)));
}

function seedCrowd(low: number, now: number): Prediction[] {
  const { start } = getRoundWindow(now);
  const r = mulberry32(Math.floor(start / DAY) * 7 + 7);
  const n = Math.max(40, Math.round(2350 * elapsedShare(now)));
  const recentAgo = [32, 61, 128, 196, 263, 341, 420, 534, 655, 790, 958, 1130].map((s) => s * 1000);
  const older = n - recentAgo.length;
  const span = Math.max(MIN, now - 20 * MIN - start);
  const out: Prediction[] = [];
  for (let i = 0; i < older; i++) {
    out.push({
      id: `d${i}`,
      wallet: wallet(r),
      price: sampleCall(r, low),
      submittedAt: Math.round(start + span * Math.pow(r(), 0.85)),
      signature: signature(r),
    });
  }
  out.sort((a, b) => a.submittedAt - b.submittedAt);
  for (let j = recentAgo.length - 1; j >= 0; j--) {
    out.push({ id: `dr${j}`, wallet: wallet(r), price: sampleCall(r, low), submittedAt: now - recentAgo[j], signature: signature(r) });
  }
  return out;
}

export function createDemoSources(price: PriceSource) {
  let ref: Promise<{ low: number; spot: number }> | null = null;
  const reference = () => {
    ref ??= price.loadHistory(getRoundWindow(Date.now()).start, Date.now()).then((c: Candle[]) => {
      if (!c.length) throw new Error("no candles");
      return { low: Math.min(...c.map((x) => x.l)), spot: c[c.length - 1].c };
    });
    ref.catch(() => (ref = null));
    return ref;
  };

  const predictions: PredictionSource = {
    async load() {
      const { low } = await reference();
      return seedCrowd(low, Date.now());
    },
    subscribe(_round, onPrediction) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let stopped = false;
      const r = mulberry32((Date.now() % 2147483647) | 0);
      let i = 0;
      const tick = (low: number) => {
        timer = setTimeout(() => {
          if (stopped) return;
          onPrediction({ id: `dl${Date.now()}-${i++}`, wallet: wallet(r), price: sampleCall(r, low), submittedAt: Date.now(), signature: signature(r) });
          tick(low);
        }, 4000 + r() * 6000);
      };
      reference()
        .then(({ low }) => !stopped && tick(low))
        .catch(() => {});
      return () => {
        stopped = true;
        clearTimeout(timer);
      };
    },
    async submit() {
      throw new Error("Submissions open at launch.");
    },
  };

  const rounds: RoundSource = {
    subscribePool(_round, onPool) {
      let v = Math.round((3.5 + 20 * elapsedShare(Date.now())) * 100) / 100;
      onPool(v);
      const id = setInterval(() => {
        if (Math.random() < 0.55) {
          v = Math.round((v + 0.01 + Math.random() * 0.03) * 100) / 100;
          onPool(v);
        }
      }, 9000);
      return () => clearInterval(id);
    },
    async loadPrevious(): Promise<SettledRound | null> {
      // The actual low is REAL (Coinbase, previous week); the winner is illustrative.
      const res = await fetch("/api/btc/week?offset=1", { cache: "force-cache" });
      if (!res.ok) return null;
      const { candles } = (await res.json()) as { candles: Candle[] };
      if (!candles?.length) return null;
      let low = candles[0];
      for (const c of candles) if (c.l < low.l) low = c;
      const { start, close } = getRoundWindow(Date.now());
      const winning = Math.round(low.l / 10) * 10;
      return {
        number: 0,
        start: start - 7 * DAY,
        close: close - 7 * DAY,
        actualLow: low.l,
        winningPrediction: winning,
        winner: wallet(mulberry32(Math.floor(start / DAY))),
        winnerSignedAt: start - 7 * DAY + DAY + 14 * HOUR + 6 * MIN,
        entries: 1206,
        feesPaidSol: 14.06,
        payoutTx: "",
        explorerUrl: "",
      };
    },
  };

  return { predictions, rounds };
}
