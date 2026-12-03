# ChainWrapped

**Your year on-chain, Wrapped style.**

Paste a wallet address, get your year as a 16-slide story: every swap, every mint, every chain — graded with a Wallet Score, a persona, and a shareable poster. Spotify Wrapped energy, for crypto wallets.

BSC, Ethereum and Solana are all first-class — BSC leads the ordering (the home chain), Solana sits right alongside the EVM chains.

> Phase 2 runs on real chain data, keyless only: Ethereum via the
> Routescan API, Solana via the public mainnet RPC, prices via the
> CoinGecko demo API (no key). BSC has no keyless history source
> (pruned public RPCs, logs disabled, Etherscan BSC is paid-only), so
> BSC shows clearly-labelled sample data for active wallets and honest
> zeros for inactive ones. The landing defaults to a fictional demo
> wallet; paste any EVM or Solana address to see its real 2026.

## Features

- **16-slide story player** — auto-advances every ~6s, story progress bars, tap left/right to navigate, arrow keys, hold to pause, spring transitions, animated gradient per slide, count-up numbers, staggered bars.
- **Wallet Score (0–100) + letter grade (S/A/B/C/D)** — computed from the stats by `lib/grading.ts`, never hardcoded. Sub-scores: Activity, Profitability, Diversification, Diamond Hands, Explorer.
- **Persona** — rule-based, e.g. *The Quiet Accumulator*, *The Sharp Trader*, *The Chain Explorer*.
- **Chain switcher** — All chains / BSC / Ethereum / Solana. Stats re-aggregate per selection.
- **Share poster** — the final slide renders a poster you can download as PNG (`html-to-image`).

## The 16 slides

1. Cover — your 2026 on-chain Wrapped
2. Total transactions
3. Total gas & fees (native + USD, per-chain breakdown)
4. Total volume moved
5. Most active month + busiest day
6. Top 3 tokens by volume
7. Best trade
8. Worst trade (honest and fun)
9. Diamond hands — longest-held token
10. NFTs collected
11. Chains used + protocols touched
12. Win rate
13. Portfolio peak value
14. Wallet Score + sub-grade bars
15. Persona
16. Share card — downloadable poster PNG

## Tech stack

- Next.js 16 (App Router) + TypeScript + React 19
- Tailwind CSS 4
- Framer Motion — story transitions and staggered entrances
- html-to-image — poster PNG export

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), pick your chains, hit **Play my Wrapped**.

Production build:

```bash
npm run build
npm start
```

## Environment variables

Phase 1 needs none of these — mock data only. Copy `.env.example` to `.env.local` when the real adapters land:

| Variable | Used for |
| --- | --- |
| `COINGECKO_API_KEY` | Token prices (CoinGecko Demo plan is free) |
| `HELIUS_API_KEY` | Solana RPC + parsed transaction history |
| `BSCSCAN_API_KEY` | BSC transaction history |
| `ETHERSCAN_API_KEY` | Ethereum transaction history |

Never commit real keys. `.env.local` is git-ignored.

## Project structure

```
src/
  app/
    page.tsx          # landing + chain switcher + story entry
    layout.tsx        # fonts, metadata
    globals.css       # Tailwind + theme
  components/
    StoryPlayer.tsx   # auto-advance, progress bars, tap/keyboard nav
    slides.tsx        # the 16 slides + per-slide gradients
    ShareCard.tsx     # poster (inline styles only — PNG export safe)
    CountUp.tsx       # animated numbers
  lib/
    types.ts          # ChainStats, AggregatedStats, chain metadata
    mockData.ts       # demo wallet — full realistic data for BSC, Ethereum and Solana
    adapters.ts       # ChainAdapter interface + MockAdapter + aggregation
    grading.ts        # Wallet Score engine + persona picker
```

## How it works

1. **Adapters** (`lib/adapters.ts`) — each chain implements `getYearStats(address, year)`. Today only `MockAdapter` exists; real adapters (BscScan, Etherscan, Helius) implement the same interface and slot in without touching the UI or grading.
2. **Aggregation** — per-chain stats merge into one `AggregatedStats` view: sums for txns/fees/volume, best/worst trade by P&L, longest hold, merged top tokens, union of protocols.
3. **Grading** (`lib/grading.ts`) — five sub-scores computed from the stats, weighted into the 0–100 Wallet Score, mapped to a letter grade; the persona is picked by rule from the sub-scores.

## Roadmap

- [x] Phase 1 — full experience on mock data (this build)
- [ ] Phase 2 — real chain data: BscScan + Etherscan adapters first, CoinGecko for prices, Helius for Solana
- [ ] Address input — any wallet, not just the demo one
- [ ] Deploy to Vercel

## License

MIT
