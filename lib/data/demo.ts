import { POT_SPLIT } from "../config";
import type { Prediction } from "../predictions/types";
import { DAY, HOUR, MIN } from "../round";
import { dailyRound, weeklyRound, type RoundKind, type RoundRef } from "../rounds";
import { niceStep } from "../scale";
import type { PredictionSource, PriceSource, RoundSource, SettledRound } from "./types";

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

/** Daily crowd: calls on today's 00:00 UTC close, anchored on spot. */
function sampleClose(r: Rng, spot: number): number {
  const x = r();
  let m: number;
  if (x < 0.55) m = 0.997 + gaussian(r) * 0.012;
  else if (x < 0.8) m = 1 + gaussian(r) * 0.004;
  else if (x < 0.92) m = 0.97 + gaussian(r) * 0.02;
  else m = 1.025 + gaussian(r) * 0.015;
  let p = spot * Math.max(0.85, Math.min(1.15, m));
  const big = niceStep(spot / 100);
  const s = r();
  if (s < 0.08) p = Math.round(p / big) * big;
  else if (s < 0.26) p = Math.round(p / (big / 10)) * (big / 10);
  else p = Math.round(p);
  return p;
}

function seedCrowd(round: RoundRef, ref: number, now: number): Prediction[] {
  const info = round.kind === "daily" ? dailyRound(now) : weeklyRound(now);
  const r = mulberry32(hash(round.id));
  const windowEnd = Math.min(now, info.lock);
  const share = Math.min(1, Math.max(0.02, (windowEnd - info.start) / (info.lock - info.start)));
  const n = round.kind === "daily" ? Math.max(15, Math.round(640 * share)) : Math.max(40, Math.round(2350 * share));
  const sample = round.kind === "daily" ? sampleClose : sampleCall;
  const recentAgo = (round.kind === "daily" ? [41, 96, 170, 260, 377, 512, 690, 905, 1180, 1500, 1840] : [32, 61, 128, 196, 263, 341, 420, 534, 655, 790, 958, 1130]).map(
    (x) => x * 1000,
  );
  const lastAt = windowEnd;
  const recent = now < info.lock ? recentAgo : [];
  const older = n - recent.length;
  const span = Math.max(MIN, lastAt - (recent.length ? 35 * MIN : 0) - info.start);
  const out: Prediction[] = [];
  for (let i = 0; i < older; i++) {
    out.push({
      id: `${round.id}-${i}`,
      wallet: wallet(r),
      price: sample(r, ref),
      submittedAt: Math.round(info.start + span * Math.pow(r(), 0.85)),
      signature: signature(r),
    });
  }
  out.sort((a, b) => a.submittedAt - b.submittedAt);
  for (let j = recent.length - 1; j >= 0; j--) {
    out.push({ id: `${round.id}-r${j}`, wallet: wallet(r), price: sample(r, ref), submittedAt: now - recent[j], signature: signature(r) });
  }
  return out;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

/** Simulated creator-fee rate (SOL / hour) for the demo pots. */
const DEMO_FEES_PER_HOUR = 0.145;

export function createDemoSources(price: PriceSource) {
  const refs = new Map<string, Promise<number>>();
  /** weekly: the live weekly low. daily: live spot. */
  const reference = (kind: RoundKind) => {
    const key = kind;
    let p = refs.get(key);
    if (!p) {
      p = price.loadCandles(kind === "daily" ? "day" : "week").then(({ candles }) => {
        if (!candles.length) throw new Error("no candles");
        return kind === "daily" ? candles[candles.length - 1].c : Math.min(...candles.map((c) => c.l));
      });
      p.catch(() => refs.delete(key));
      refs.set(key, p);
    }
    return p;
  };

  const predictions: PredictionSource = {
    async load(round) {
      const ref = await reference(round.kind);
      return seedCrowd(round, ref, Date.now());
    },
    subscribe(round, onPrediction) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let stopped = false;
      const r = mulberry32((Date.now() % 2147483647) | 0);
      const info = round.kind === "daily" ? dailyRound(Date.now()) : weeklyRound(Date.now());
      const sample = round.kind === "daily" ? sampleClose : sampleCall;
      const [min, max] = round.kind === "daily" ? [6000, 14000] : [4000, 10000];
      let i = 0;
      const tick = (ref: number) => {
        timer = setTimeout(() => {
          if (stopped || Date.now() >= info.lock) return;
          onPrediction({ id: `${round.id}-l${Date.now()}-${i++}`, wallet: wallet(r), price: sample(r, ref), submittedAt: Date.now(), signature: signature(r) });
          tick(ref);
        }, min + r() * (max - min));
      };
      reference(round.kind)
        .then((ref) => !stopped && tick(ref))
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
    subscribePool(round, onPool) {
      const info = round.kind === "daily" ? dailyRound(Date.now()) : weeklyRound(Date.now());
      const split = POT_SPLIT[round.kind];
      const hours = Math.max(0.2, (Math.min(Date.now(), info.settle) - info.start) / HOUR);
      let v = Math.round(split * DEMO_FEES_PER_HOUR * hours * 100) / 100;
      onPool(v);
      const id = setInterval(() => {
        if (Math.random() < 0.6) {
          v = Math.round((v + split * (0.02 + Math.random() * 0.04)) * 100) / 100;
          onPool(v);
        }
      }, 9000);
      return () => clearInterval(id);
    },
    async loadPrevious(kind): Promise<SettledRound | null> {
      // The actual outcome is REAL (Coinbase); the winner and amounts are illustrative.
      const { candles } = await price.loadCandles(kind === "daily" ? "day" : "week", 1);
      if (!candles?.length) return null;
      const now = Date.now();
      const r = mulberry32(hash(`${kind}-prev-${Math.floor(now / DAY)}`));
      if (kind === "daily") {
        const { start } = dailyRound(now);
        const actual = candles[candles.length - 1].c;
        return {
          kind,
          label: dailyRound(start - DAY).label,
          start: start - DAY,
          settle: start,
          actual,
          winningPrediction: Math.round(actual / 10) * 10 + (r() < 0.5 ? -10 : 10),
          winner: wallet(r),
          winnerSignedAt: start - DAY + 9 * HOUR + 41 * MIN,
          entries: 512,
          paidSol: Math.round(POT_SPLIT.daily * DEMO_FEES_PER_HOUR * 24 * 100) / 100,
          payoutTx: "",
          explorerUrl: "",
        };
      }
      let low = candles[0];
      for (const c of candles) if (c.l < low.l) low = c;
      const { start, settle } = weeklyRound(now);
      return {
        kind,
        label: "Round 000",
        start: start - 7 * DAY,
        settle: settle - 7 * DAY,
        actual: low.l,
        winningPrediction: Math.round(low.l / 10) * 10,
        winner: wallet(r),
        winnerSignedAt: start - 7 * DAY + DAY + 14 * HOUR + 6 * MIN,
        entries: 1206,
        paidSol: 14.06,
        payoutTx: "",
        explorerUrl: "",
      };
    },
  };

  return { predictions, rounds };
}
