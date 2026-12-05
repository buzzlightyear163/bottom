"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CONSENSUS } from "@/lib/config";
import type { Candle, CandleRange, DataSources, PriceTick, PricePoint, SettledRound } from "@/lib/data/types";
import { countBelow, crowdedRange, mean, median, rankByDistance } from "@/lib/predictions/stats";
import type { Prediction, RankedPrediction } from "@/lib/predictions/types";
import { HOUR } from "@/lib/round";
import { dailyRound, weeklyRound, type RoundInfo, type RoundKind } from "@/lib/rounds";
import { consensusDomain, dailyConsensusDomain, type ConsensusDomain } from "@/lib/scale";

export type Availability = "unavailable" | "loading" | "ready";
export type PriceStatus = "loading" | "live" | "reconnecting" | "offline";

export type SeriesState = {
  status: "loading" | "ready" | "offline";
  interval: number;
  series: PricePoint[];
  open: number | null;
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
  /** weekly: the bearish tail under ~77% of the low. daily: calls below today's open. */
  tail: { below: number; count: number; share: number };
  domain: ConsensusDomain | null;
};

export type RoundView = {
  info: RoundInfo;
  locked: boolean;
  /** Price series behind this round's chart (weekly: hourly; daily: 5-minute). */
  chart: SeriesState;
  /** What calls are ranked against right now: the weekly low, or spot (as if today closed now). */
  target: number | null;
  predictionsStatus: Availability;
  predictions: Prediction[];
  sortedPrices: number[];
  consensus: Consensus;
  ranked: RankedPrediction[];
  recent: Prediction[];
  lastHourCount: number;
  pot: number | null;
  potStatus: Availability;
  potTickAt: number;
  previous: SettledRound | null;
  previousStatus: Availability;
  canSubmit: boolean;
  myPrediction: Prediction | null;
};

type MarketContextValue = {
  now: number;
  demo: boolean;
  feedName: string;
  priceStatus: PriceStatus;
  price: number | null;
  tickAt: number;
  selected: RoundKind;
  select: (kind: RoundKind) => void;
  views: Record<RoundKind, RoundView>;
  /** The selected round. */
  current: RoundView;
  draftCall: number | null;
  setDraftCall: (v: number | null) => void;
  submitPrediction: (input: { price: number; wallet: string; message: string; signature: string }) => Promise<Prediction>;
};

const MarketContext = createContext<MarketContextValue | null>(null);

const KINDS: RoundKind[] = ["weekly", "daily"];
const RANGE: Record<RoundKind, CandleRange> = { weekly: "week", daily: "day" };

const emptySeries = (interval: number): SeriesState => ({
  status: "loading",
  interval,
  series: [],
  open: null,
  high: null,
  highAt: 0,
  low: null,
  lowAt: 0,
  newLowAt: null,
});

function fromCandles(candles: Candle[], interval: number, now: number): SeriesState {
  const series: PricePoint[] = [{ t: candles[0].t, p: candles[0].o }];
  let high = -Infinity;
  let low = Infinity;
  let highAt = candles[0].t;
  let lowAt = candles[0].t;
  for (const c of candles) {
    series.push({ t: Math.min(now, c.t + interval), p: c.c });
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
  return { status: "ready", interval, series, open: candles[0].o, high, highAt, low, lowAt, newLowAt: null };
}

function applyTick(s: SeriesState, { t, p, lo, hi }: PriceTick): SeriesState {
  if (!s.series.length) return s;
  const series = s.series.slice();
  const last = series[series.length - 1];
  const prevFixed = series[series.length - 2]?.t ?? last.t;
  if (t >= prevFixed + s.interval) {
    series[series.length - 1] = { t: prevFixed + s.interval, p: last.p };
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
    series,
    high: newHigh ? tickHigh : s.high,
    highAt: newHigh ? t : s.highAt,
    low: newLow ? tickLow : s.low,
    lowAt: newLow ? t : s.lowAt,
    newLowAt: newLow ? t : s.newLowAt,
  };
}

/**
 * Owns all market state for both rounds. Reads only from `sources`; a missing
 * source means "not live yet" and the UI renders its empty state.
 */
export function MarketProvider({ children, sources }: { children: ReactNode; sources: DataSources }) {
  const [boot] = useState(() => {
    const now = Date.now();
    return { now, info: { weekly: weeklyRound(now), daily: dailyRound(now) } as Record<RoundKind, RoundInfo> };
  });
  const info = boot.info;
  const demo = !!sources.demo;

  const [now, setNow] = useState(boot.now);
  const [selected, setSelected] = useState<RoundKind>(() =>
    typeof window !== "undefined" && window.location.hash === "#daily" ? "daily" : "weekly",
  );
  const [priceStatus, setPriceStatus] = useState<PriceStatus>("loading");
  const [spot, setSpot] = useState<{ price: number | null; tickAt: number }>({ price: null, tickAt: 0 });
  const [series, setSeries] = useState<Record<RoundKind, SeriesState>>({ weekly: emptySeries(HOUR), daily: emptySeries(300_000) });
  const [preds, setPreds] = useState<Record<RoundKind, Prediction[]>>({ weekly: [], daily: [] });
  const [predStatus, setPredStatus] = useState<Record<RoundKind, Availability>>(() => {
    const s: Availability = sources.predictions ? "loading" : "unavailable";
    return { weekly: s, daily: s };
  });
  const [pots, setPots] = useState<Record<RoundKind, { sol: number | null; at: number }>>({
    weekly: { sol: null, at: 0 },
    daily: { sol: null, at: 0 },
  });
  const [previous, setPrevious] = useState<Record<RoundKind, SettledRound | null>>({ weekly: null, daily: null });
  const [previousStatus, setPreviousStatus] = useState<Record<RoundKind, Availability>>(() => {
    const s: Availability = sources.rounds ? "loading" : "unavailable";
    return { weekly: s, daily: s };
  });
  const [mine, setMine] = useState<Record<RoundKind, Prediction | null>>({ weekly: null, daily: null });
  const [draftCall, setDraftCall] = useState<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Candle history for both rounds, retried until it loads.
  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const load = async (kind: RoundKind) => {
      try {
        const { interval, candles } = await sources.price.loadCandles(RANGE[kind]);
        if (cancelled) return;
        if (!candles.length) throw new Error("no candles");
        setSeries((s) => ({ ...s, [kind]: fromCandles(candles, interval, Date.now()) }));
        setSpot((cur) => (cur.tickAt ? cur : { price: candles[candles.length - 1].c, tickAt: 0 }));
        setPriceStatus((st) => (st === "loading" || st === "offline" ? "live" : st));
      } catch {
        if (cancelled) return;
        setSeries((s) => (s[kind].series.length ? s : { ...s, [kind]: { ...s[kind], status: "offline" } }));
        setPriceStatus((st) => (st === "loading" ? "offline" : st));
        timers.push(setTimeout(() => void load(kind), 15_000));
      }
    };
    KINDS.forEach((k) => void load(k));
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [sources.price]);

  // Live ticks feed both series.
  useEffect(() => {
    return sources.price.subscribe(
      (tick) => {
        setSpot({ price: tick.p, tickAt: tick.t });
        setPriceStatus("live");
        setSeries((s) => ({ weekly: applyTick(s.weekly, tick), daily: applyTick(s.daily, tick) }));
      },
      (status) => setPriceStatus((st) => (status === "live" ? "live" : st === "live" ? "reconnecting" : st)),
    );
  }, [sources.price]);

  // Signed predictions per round.
  useEffect(() => {
    const src = sources.predictions;
    if (!src) return;
    let cancelled = false;
    const unsubs = KINDS.map((kind) => {
      const ref = { kind, id: info[kind].id };
      src
        .load(ref)
        .then((list) => {
          if (cancelled) return;
          setPreds((p) => {
            const ids = new Set(list.map((x) => x.id));
            return { ...p, [kind]: [...list, ...p[kind].filter((x) => !ids.has(x.id))].sort((a, b) => a.submittedAt - b.submittedAt) };
          });
          setPredStatus((s) => ({ ...s, [kind]: "ready" }));
        })
        .catch(() => !cancelled && setPredStatus((s) => ({ ...s, [kind]: "ready" })));
      return src.subscribe(ref, (pr) => setPreds((p) => (p[kind].some((x) => x.id === pr.id) ? p : { ...p, [kind]: [...p[kind], pr] })));
    });
    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [sources.predictions, info]);

  // Prize pots and previous rounds.
  useEffect(() => {
    const src = sources.rounds;
    if (!src) return;
    let cancelled = false;
    const unsubs = KINDS.map((kind) => {
      src
        .loadPrevious(kind)
        .then((r) => !cancelled && setPrevious((p) => ({ ...p, [kind]: r })))
        .catch(() => {})
        .finally(() => !cancelled && setPreviousStatus((s) => ({ ...s, [kind]: "ready" })));
      return src.subscribePool({ kind, id: info[kind].id }, (sol) => setPots((p) => ({ ...p, [kind]: { sol, at: Date.now() } })));
    });
    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [sources.rounds, info]);

  const select = useCallback((kind: RoundKind) => {
    setSelected(kind);
    setDraftCall(null);
    try {
      history.replaceState(null, "", kind === "daily" ? "#daily" : "#market");
    } catch {
      /* ignore */
    }
  }, []);

  const minute = Math.floor(now / 60_000);
  const priceKey = spot.price === null ? 0 : Math.round(spot.price);
  const dailyLocked = now >= info.daily.lock;
  const weeklyLocked = now >= info.weekly.lock;

  const views = useMemo(() => {
    const build = (kind: RoundKind): RoundView => {
      const chart = series[kind];
      const list = preds[kind];
      const sortedPrices = list.map((p) => p.price).sort((a, b) => a - b);
      const target = kind === "weekly" ? chart.low : spot.price;
      const count = sortedPrices.length;
      const formed = count >= CONSENSUS.minCalls;
      const empty = { lo: NaN, hi: NaN, count: 0, share: 0 };
      let consensus: Consensus = {
        count,
        formed,
        median: NaN,
        mean: NaN,
        crowded: empty,
        tail: { below: NaN, count: 0, share: 0 },
        domain: null,
      };
      if (spot.price !== null && chart.low !== null && chart.open !== null) {
        const domain =
          kind === "weekly"
            ? consensusDomain({ low: chart.low, price: spot.price, sorted: sortedPrices })
            : dailyConsensusDomain({ open: chart.open, price: spot.price, sorted: sortedPrices });
        const tailCount = countBelow(sortedPrices, domain.tailBelow);
        consensus = {
          count,
          formed,
          median: median(sortedPrices),
          mean: mean(sortedPrices),
          crowded: formed ? crowdedRange(sortedPrices, domain.crowdedWidth, domain.bin) : empty,
          tail: { below: domain.tailBelow, count: tailCount, share: count ? tailCount / count : 0 },
          domain,
        };
      }
      let lastHourCount = 0;
      for (let i = list.length - 1; i >= 0 && list[i].submittedAt > minute * 60_000 - HOUR; i--) lastHourCount++;
      const locked = kind === "daily" ? dailyLocked : weeklyLocked;
      return {
        info: info[kind],
        locked,
        chart,
        target,
        predictionsStatus: predStatus[kind],
        predictions: list,
        sortedPrices,
        consensus,
        ranked: target === null ? [] : rankByDistance(list, target),
        recent: list.slice(-11).reverse(),
        lastHourCount,
        pot: pots[kind].sol,
        potStatus: sources.rounds ? (pots[kind].sol === null ? "loading" : "ready") : "unavailable",
        potTickAt: pots[kind].at,
        previous: previous[kind],
        previousStatus: previousStatus[kind],
        canSubmit: !!sources.predictions && !demo && !locked,
        myPrediction: mine[kind],
      };
    };
    return { weekly: build("weekly"), daily: build("daily") };
    // spot is read via priceKey (rounded) so ranking does not resort on cents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, preds, predStatus, pots, previous, previousStatus, mine, priceKey, minute, dailyLocked, weeklyLocked, info, demo, sources]);

  const submitPrediction = useCallback(
    async (input: { price: number; wallet: string; message: string; signature: string }) => {
      if (!sources.predictions || demo) throw new Error("Submissions open at launch.");
      const kind = selected;
      const saved = await sources.predictions.submit({ round: { kind, id: info[kind].id }, ...input });
      const p = { ...saved, you: true };
      setPreds((all) => (all[kind].some((x) => x.id === p.id || x.wallet === p.wallet) ? all : { ...all, [kind]: [...all[kind], p] }));
      setMine((m) => ({ ...m, [kind]: p }));
      setDraftCall(null);
      return p;
    },
    [sources.predictions, demo, selected, info],
  );

  const value: MarketContextValue = {
    now,
    demo,
    feedName: sources.price.name,
    priceStatus,
    price: spot.price,
    tickAt: spot.tickAt,
    selected,
    select,
    views,
    current: views[selected],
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
