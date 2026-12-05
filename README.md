# BOTTOM — Call the bottom. Get paid.

Weekly BTC bottom prediction market. One free, wallet-signed call per round; the closest call to the weekly low takes the round's creator fees.

Next.js (App Router) + Tailwind CSS v4 + TypeScript. Charts are custom SVG; no chart library.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # what Vercel runs
```

## What is live, what is empty

This build contains **no simulated data**.

| Area | Source | State today |
| --- | --- | --- |
| BTC/USD price, weekly high/low, chart | Coinbase Exchange (`/api/btc/week`, `/api/btc/ticker`, public WebSocket) | Live |
| Wallet connect + message signing | Injected Phantom / Solflare / Backpack (`lib/wallet/injected.ts`) | Live |
| Predictions, heatmap, consensus, feed, leaderboard | `PredictionSource` | Empty state ("Submissions open at launch") |
| Prize pool | `RoundSource.subscribePool` | Empty state ("Opens at launch") |
| Previous round / payout | `RoundSource.loadPrevious` | Empty state ("Pending") |

## Going live

All data enters through `lib/data/live.ts`:

```ts
export function createLiveSources(): DataSources {
  return {
    price: createCoinbaseSource(),
    predictions: null, // ← plug in your PredictionSource
    rounds: null,      // ← plug in your RoundSource
  };
}
```

- **PredictionSource** (`lib/data/types.ts`): `load`, `subscribe`, `submit`. `submit` receives the wallet, price, the exact
  signed message (`lib/predictions/message.ts`) and the base58 signature. Verify the ed25519 signature server-side and enforce
  one call per wallet per round. As soon as this is non-null, the submit button, heatmap, consensus, live feed and leaderboard
  light up.
- **RoundSource**: `subscribePool` (creator-fee balance in SOL for the round) and `loadPrevious` (settled round with winner and
  payout transaction).

Fill in `LINKS` (X, contract, DexScreener, Pump.fun) in `lib/config.ts` at launch; empty links render as disabled.

## Structure

```
app/                     layout, globals.css (tokens), page, api/btc/* (Coinbase proxy)
components/
  App.tsx                composition; takes createSources()
  providers/             MarketProvider (all market state), WalletProvider
  market/                MarketHeader (headline + prize pool), MarketPanel (stats + chart)
  chart/PriceChart.tsx   price path + prediction heatmap + profile column
  predict/               PredictionPanel, RoundCountdown, RoundSpec
  consensus/             ConsensusSection, DistributionChart
  feed/ leaderboard/ rounds/ info/ layout/ wallet/ ui/
lib/
  data/                  source interfaces, Coinbase source, live wiring
  predictions/           types, stats, sign message
  wallet/                adapter interface, injected wallets, base58
  scale.ts               adaptive chart/histogram ranges (works at any BTC price)
  config.ts, round.ts, format.ts, theme.ts
```

## Rounds

| | Weekly | Daily |
| --- | --- | --- |
| Question | Where does Bitcoin bottom this week? | Where does BTC close today? |
| Calls | Mon 00:00 → Sun 23:59 UTC | 00:00 → 18:00 UTC (`DAILY_LOCK_HOUR_UTC`) |
| Settles on | Lowest BTC/USD print in the week | BTC/USD close at 00:00 UTC |
| Pot | 80% of creator fees | 20% of creator fees (`POT_SPLIT`), paid next morning |

Daily calls lock six hours before the close so nobody can call it in the last minute.
`PredictionSource` and `RoundSource` take a `RoundRef` (`{ kind: "daily" | "weekly", id }`).
