"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CONSENSUS, ROUND_CONFIG } from "@/lib/config";
import type { Candle, DataSources, PricePoint, SettledRound } from "@/lib/data/types";
import { countBelow, crowdedRange, mean, median, rankByDistance } from "@/lib/predictions/stats";
import type { Prediction, RankedPrediction } from "@/lib/predictions/types";
import { getRoundWindow, HOUR } from "@/lib/round";
import { consensusDomain } from "@/lib/scale";

export type Availability = "unavailable" | "loading" | "ready";
export type PriceStatus = "loading" | "live" | "reconnecting" | "offline";

type PriceState = {
  status: PriceStatus;
  series: PricePoint[];
  price: number | null;
  open: number | null;
  tickAt: number;
  high: number | null;
  highAt: number;
  low: number | null;
  lowAt: number;
  newLowAt: number | null;
};

export type Consensus = {
  count: number;
  /** Enough calls to show statistics (CONSENSUS.minCalls). */
  formed: boolean;
  median: number;
  mean: number;
  crowded: { lo: number; hi: number; count: number; share: number };
  tailBelow: number;
  tailCount: number;
  tailShare: number;
  domain: ReturnType<typeof consensusDomain> | null;
};

type MarketContextValue = {
  now: number;
  round: { number: number; start: number; close: number };
  locked: boolean;

  feedName: string;
  priceStatus: PriceStatus;
  price: number | null;
  tickAt: number;
  series: PricePoint[];
  weekOpen: number | null;
  weeklyHigh: number | null;
  weeklyHighAt: number;
  weeklyLow: number | null;
  weeklyLowAt: number;
  newLowAt: number | null;

  predictionsStatus: Availability;
  predictions: Prediction[];
  sortedPrices: number[];
  consensus: Consensus;
  ranked: RankedPrediction[];
  recent: Prediction[];
  lastHourCount: number;

  poolStatus: Availability;
  poolSol: number | null;
  poolTickAt: number;

  previousStatus: Availability;
  previous: SettledRound | null;

  canSubmit: boolean;
  /** Calls, pool and past rounds are labelled demo data. */
  demo: boolean;
  myPrediction: Prediction | null;
  draftCall: number | null;
  setDraftCall: (v: number | null) => void;
  submitPrediction: (input: { price: number; wallet: string; message: string; signature: string }) => Promise<Prediction>;
};

const MarketContext = createContext<MarketContextValue | null>(null);

function fromCandles(candles: Candle[], interval: number, now: number): Partial<PriceState> {
  const series: PricePoint[] = [{ t: candles[0].t, p: candles[0].o }];
  let high = -Infinity;
  let low = Infinity;
  let highAt = candles[0].t;
  let lowAt = candles[0].t;
  for (const c of candles) {
    const end = Math.min(now, c.t + interval);
    series.push({ t: end, p: c.c });
    const mid = Math.min(now, c.t + interval / 2);
    if (c.h > high) {
      high = c.h;
      highAt = mid;
    }
    if (c.l < low) {
      low = c.l;
      lowAt = mid;
    }
  }
  return { series, open: candles[0].o, high, highAt, low, lowAt, price: candles[candles.length - 1].c };
}

/**
 * Owns all market state. Reads only from `sources`; a missing source means
 * "not live yet" and the UI renders its empty state.
 */
export function MarketProvider({ children, sources }: { children: ReactNode; sources: DataSources }) {
  const [boot] = useState(() => {
    const now = Date.now();
    return { now, win: getRoundWindow(now) };
  });
  const round = useMemo(() => ({ number: ROUND_CONFIG.number, ...boot.win }), [boot]);

  const [now, setNow] = useState(boot.now);
  const [px, setPx] = useState<PriceState>({
    status: "loading",
    series: [],
    price: null,
    open: null,
    tickAt: 0,
    high: null,
    highAt: 0,
    low: null,
    lowAt: 0,
    newLowAt: null,
  });
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [predictionsStatus, setPredictionsStatus] = useState<Availability>(sources.predictions ? "loading" : "unavailable");
  const [pool, setPool] = useState<{ sol: number | null; at: number }>({ sol: null, at: 0 });
  const [previous, setPrevious] = useState<SettledRound | null>(null);
  const [previousStatus, setPreviousStatus] = useState<Availability>(sources.rounds ? "loading" : "unavailable");
  const [myPrediction, setMyPrediction] = useState<Prediction | null>(null);
  const [draftCall, setDraftCall] = useState<number | null>(null);

  // 1s clock: countdowns and "32s ago" labels.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Week history, retried until it loads.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const candles = await sources.price.loadHistory(round.start, Date.now());
        if (cancelled) return;
        if (!candles.length) throw new Error("no candles");
        const base = fromCandles(candles, sources.price.interval, Date.now());
        setPx((s) => {
          const next = { ...s, ...base, status: s.status === "loading" || s.status === "offline" ? "live" : s.status } as PriceState;
          // A tick that arrived before the history wins for the latest price.
          if (s.price !== null && s.tickAt > 0 && next.series.length) {
            next.price = s.price;
            next.series[next.series.length - 1] = { t: s.tickAt, p: s.price };
          }
          return next;
        });
      } catch {
        if (cancelled) return;
        setPx((s) => (s.series.length ? s : { ...s, status: "offline" }));
        timer = setTimeout(load, 15_000);
      }
    };
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sources.price, round.start]);

  // Live ticks.
  useEffect(() => {
    const interval = sources.price.interval || HOUR;
    return sources.price.subscribe(
      ({ t, p, lo, hi }) => {
        setPx((s) => {
          if (!s.series.length) return { ...s, price: p, tickAt: t };
          const series = s.series.slice();
          const last = series[series.length - 1];
          const prevFixed = series[series.length - 2]?.t ?? last.t;
          if (t >= prevFixed + interval) {
            series[series.length - 1] = { t: prevFixed + interval, p: last.p };
            series.push({ t, p });
          } else {
            series[series.length - 1] = { t, p };
          }
          const tickLow = lo ?? p;
          const tickHigh = hi ?? p;
          const newLow = s.low !== null && tickLow < s.low;
          const newHigh = s.high !== null && tickHigh > s.high;
          return {
            ...s,
            status: "live",
            series,
            price: p,
            tickAt: t,
            high: newHigh ? tickHigh : s.high,
            highAt: newHigh ? t : s.highAt,
            low: newLow ? tickLow : s.low,
            lowAt: newLow ? t : s.lowAt,
            newLowAt: newLow ? t : s.newLowAt,
          };
        });
      },
      (status) => setPx((s) => ({ ...s, status: status === "live" ? (s.series.length ? "live" : s.status) : "reconnecting" })),
    );
  }, [sources.price]);

  // Signed predictions.
  useEffect(() => {
    const src = sources.predictions;
    if (!src) return;
    let cancelled = false;
    src
      .load(round.number)
      .then((list) => {
        if (cancelled) return;
        setPredictions((cur) => {
          const ids = new Set(list.map((p) => p.id));
          return [...list, ...cur.filter((p) => !ids.has(p.id))].sort((a, b) => a.submittedAt - b.submittedAt);
        });
        setPredictionsStatus("ready");
      })
      .catch(() => !cancelled && setPredictionsStatus("ready"));
    const unsub = src.subscribe(round.number, (p) => setPredictions((list) => (list.some((x) => x.id === p.id) ? list : [...list, p])));
    return () => {
      cancelled = true;
      unsub();
    };
  }, [sources.predictions, round.number]);

  // Prize pool and the previous round.
  useEffect(() => {
    const src = sources.rounds;
    if (!src) return;
    let cancelled = false;
    src
      .loadPrevious(round.number)
      .then((r) => !cancelled && setPrevious(r))
      .finally(() => !cancelled && setPreviousStatus("ready"));
    const unsub = src.subscribePool(round.number, (sol) => setPool({ sol, at: Date.now() }));
    return () => {
      cancelled = true;
      unsub();
    };
  }, [sources.rounds, round.number]);

  const sortedPrices = useMemo(() => predictions.map((p) => p.price).sort((a, b) => a - b), [predictions]);
  const ranked = useMemo(() => (px.low === null ? [] : rankByDistance(predictions, px.low)), [predictions, px.low]);
  const recent = useMemo(() => predictions.slice(-11).reverse(), [predictions]);

  const priceBucket = px.price === null ? 0 : Math.round(px.price / 250);
  const consensus = useMemo<Consensus>(() => {
    const count = sortedPrices.length;
    const formed = count >= CONSENSUS.minCalls;
    const empty = { lo: NaN, hi: NaN, count: 0, share: 0 };
    if (px.low === null || px.price === null) {
      return { count, formed, median: NaN, mean: NaN, crowded: empty, tailBelow: NaN, tailCount: 0, tailShare: 0, domain: null };
    }
    const domain = consensusDomain({ low: px.low, price: px.price, sorted: sortedPrices });
    const tailCount = countBelow(sortedPrices, domain.tailBelow);
    return {
      count,
      formed,
      median: median(sortedPrices),
      mean: mean(sortedPrices),
      crowded: formed ? crowdedRange(sortedPrices, domain.crowdedWidth, domain.bin) : empty,
      tailBelow: domain.tailBelow,
      tailCount,
      tailShare: count ? tailCount / count : 0,
      domain,
    };
    // priceBucket keeps this from recomputing on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedPrices, px.low, priceBucket]);

  const minute = Math.floor(now / 60_000);
  const lastHourCount = useMemo(() => {
    let c = 0;
    for (let i = predictions.length - 1; i >= 0 && predictions[i].submittedAt > minute * 60_000 - HOUR; i--) c++;
    return c;
  }, [predictions, minute]);

  const locked = now >= round.close;
  const demo = !!sources.demo;
  const canSubmit = !!sources.predictions && !demo && !locked;

  const submitPrediction = useCallback(
    async (input: { price: number; wallet: string; message: string; signature: string }) => {
      if (!sources.predictions) throw new Error("Submissions are not open yet.");
      const saved = await sources.predictions.submit({ round: round.number, ...input });
      const mine = { ...saved, you: true };
      setPredictions((list) => (list.some((x) => x.id === mine.id || x.wallet === mine.wallet) ? list : [...list, mine]));
      setMyPrediction(mine);
      setDraftCall(null);
      return mine;
    },
    [sources.predictions, round.number],
  );

  const value: MarketContextValue = {
    now,
    round,
    locked,
    feedName: sources.price.name,
    priceStatus: px.status,
    price: px.price,
    tickAt: px.tickAt,
    series: px.series,
    weekOpen: px.open,
    weeklyHigh: px.high,
    weeklyHighAt: px.highAt,
    weeklyLow: px.low,
    weeklyLowAt: px.lowAt,
    newLowAt: px.newLowAt,
    predictionsStatus,
    predictions,
    sortedPrices,
    consensus,
    ranked,
    recent,
    lastHourCount,
    poolStatus: sources.rounds ? (pool.sol === null ? "loading" : "ready") : "unavailable",
    poolSol: pool.sol,
    poolTickAt: pool.at,
    previousStatus,
    previous,
    canSubmit,
    demo,
    myPrediction,
    draftCall,
    setDraftCall,
    submitPrediction,
  };

  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket() {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error("useMarket must be used inside <MarketProvider>");
  return ctx;
}
