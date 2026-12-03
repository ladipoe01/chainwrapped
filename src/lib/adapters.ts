import type {
  AggregatedStats,
  ChainFilter,
  ChainId,
  ChainStats,
  TopToken,
  Trade,
  WalletYear,
} from "./types";
import { CHAINS } from "./types";
import { DEMO_WALLET } from "./mockData";

/**
 * Chain adapter interface.
 *
 * Phase 1 ships the MockAdapter only. Real adapters (BscScan, Etherscan,
 * Helius/Solana RPC + CoinGecko for prices) implement this same shape
 * and slot in without touching the UI or the grading engine.
 */
export interface ChainAdapter {
  chain: ChainId;
  /** Fetch one wallet's full-year stats for this chain. */
  getYearStats(address: string, year: number): Promise<ChainStats>;
}

export class MockAdapter implements ChainAdapter {
  chain: ChainId;

  constructor(chain: ChainId) {
    this.chain = chain;
  }

  async getYearStats(_address: string, _year: number): Promise<ChainStats> {
    const found = DEMO_WALLET.chains.find((c) => c.chain === this.chain);
    if (!found) throw new Error(`No mock data for chain ${this.chain}`);
    // Simulate a network round-trip so loading states are real.
    await new Promise((r) => setTimeout(r, 350));
    return found;
  }
}

/** Mock adapters exist only for the demo wallet's three chains. */
export const ADAPTERS: Partial<Record<ChainId, ChainAdapter>> = {
  bsc: new MockAdapter("bsc"),
  ethereum: new MockAdapter("ethereum"),
  solana: new MockAdapter("solana"),
};

/** Does the demo wallet have mock data for this chain? */
export function hasMockData(chain: ChainId): boolean {
  return ADAPTERS[chain] !== undefined;
}

/**
 * All-zero stats for one chain — used when the demo wallet is viewed on
 * a chain it has no mock data for (e.g. Robinhood). Honest zeros, never
 * the demo numbers under another chain's name.
 */
export function zeroChainStats(chain: ChainId, address: string): ChainStats {
  const native = CHAINS[chain].symbol;
  return {
    chain,
    address,
    txCount: 0,
    activeDays: 0,
    firstTxDate: "—",
    feesNative: 0,
    feesUsd: 0,
    volumeUsd: 0,
    mostActiveMonth: "—",
    mostActiveMonthTxns: 0,
    mostActiveDay: "—",
    mostActiveDayTxns: 0,
    topTokens: [],
    distinctTokens: 0,
    bestTrade: { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" },
    worstTrade: { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" },
    longestHold: { symbol: native, days: 0, bought: "—", stillHeld: false },
    nfts: { count: 0, collections: 0, topCollection: "—", topCollectionCount: 0 },
    protocols: [],
    winRate: 0,
    profitableTrades: 0,
    totalTrades: 0,
    realizedPnlUsd: 0,
    peakValueUsd: 0,
    peakDate: "—",
  };
}

/** Load the demo wallet's year across the requested chains. */
export async function loadWalletYear(
  wallet: WalletYear,
  filter: ChainFilter,
): Promise<AggregatedStats> {
  const wanted: ChainId[] =
    filter === "all" ? ["bsc", "ethereum", "solana"] : [filter];
  const stats = await Promise.all(
    wanted.map((id) => {
      const adapter = ADAPTERS[id];
      if (!adapter) throw new Error(`No mock data for chain ${id}`);
      return adapter.getYearStats(wallet.address, wallet.year);
    }),
  );
  return aggregate(wallet, stats);
}

/** Merge per-chain stats into one view. All math lives here, not in UI. */
export function aggregate(wallet: WalletYear, stats: ChainStats[]): AggregatedStats {
  const pick = <T,>(arr: ChainStats[], fn: (s: ChainStats) => T): T[] =>
    arr.map(fn);

  const txCount = stats.reduce((n, s) => n + s.txCount, 0);
  const feesUsd = stats.reduce((n, s) => n + s.feesUsd, 0);
  const volumeUsd = stats.reduce((n, s) => n + s.volumeUsd, 0);
  const profitableTrades = stats.reduce((n, s) => n + s.profitableTrades, 0);
  const totalTrades = stats.reduce((n, s) => n + s.totalTrades, 0);
  const realizedPnlUsd = stats.reduce((n, s) => n + s.realizedPnlUsd, 0);
  const peakValueUsd = stats.reduce((n, s) => n + s.peakValueUsd, 0);

  // Most active month/day = the single biggest month/day across chains.
  const month = stats.reduce((best, s) =>
    s.mostActiveMonthTxns > best.mostActiveMonthTxns ? s : best,
  );
  const day = stats.reduce((best, s) =>
    s.mostActiveDayTxns > best.mostActiveDayTxns ? s : best,
  );

  // Top tokens merged by symbol, keeping the highest-volume entry's colour.
  const bySymbol = new Map<string, TopToken>();
  for (const s of stats) {
    for (const t of s.topTokens) {
      const existing = bySymbol.get(t.symbol);
      if (existing) existing.volumeUsd += t.volumeUsd;
      else bySymbol.set(t.symbol, { ...t });
    }
  }
  const topTokens = [...bySymbol.values()]
    .sort((a, b) => b.volumeUsd - a.volumeUsd)
    .slice(0, 3);

  const bestTrade = stats.reduce<Trade>(
    (best, s) => (s.bestTrade.pnlUsd > best.pnlUsd ? s.bestTrade : best),
    stats[0].bestTrade,
  );
  const worstTrade = stats.reduce<Trade>(
    (worst, s) => (s.worstTrade.pnlUsd < worst.pnlUsd ? s.worstTrade : worst),
    stats[0].worstTrade,
  );
  const longestHold = stats.reduce<ChainStats["longestHold"]>(
    (best, s) => (s.longestHold.days > best.days ? s.longestHold : best),
    stats[0].longestHold,
  );

  const topNftChain = stats.reduce<ChainStats["nfts"]>(
    (best, s) => (s.nfts.topCollectionCount > best.topCollectionCount ? s.nfts : best),
    stats[0].nfts,
  );
  const nfts = {
    count: stats.reduce((n, s) => n + s.nfts.count, 0),
    collections: stats.reduce((n, s) => n + s.nfts.collections, 0),
    topCollection: topNftChain.topCollection,
    topCollectionCount: topNftChain.topCollectionCount,
  };

  const protocols = [...new Set(stats.flatMap((s) => s.protocols))];
  const chainsUsed = stats.map((s) => s.chain);
  const chainIds = stats.map((s) => s.chain);

  // Active days overlap across chains; cap at 365 so the number stays sane.
  const activeDays = Math.min(
    365,
    Math.round(stats.reduce((n, s) => n + s.activeDays, 0) * 0.82),
  );

  const firstTxDate = stats
    .map((s) => s.firstTxDate)
    .sort((a, b) => monthIndex(a) - monthIndex(b))[0];

  const peak = stats.reduce((best, s) =>
    s.peakValueUsd > best.peakValueUsd ? s : best,
  );

  const label =
    stats.length === 1
      ? CHAINS[stats[0].chain].name
      : stats.length === 2
        ? stats.map((s) => CHAINS[s.chain].short).join(" + ")
        : "All chains";

  return {
    label,
    chainIds,
    address: wallet.address,
    txCount,
    activeDays,
    firstTxDate,
    feesUsd,
    feeBreakdown: pick(stats, (s) => ({
      chain: s.chain,
      native: s.feesNative,
      symbol: CHAINS[s.chain].symbol,
      usd: s.feesUsd,
    })),
    volumeUsd,
    mostActiveMonth: month.mostActiveMonth,
    mostActiveMonthTxns: month.mostActiveMonthTxns,
    mostActiveDay: day.mostActiveDay,
    mostActiveDayTxns: day.mostActiveDayTxns,
    topTokens,
    distinctTokens: stats.reduce((n, s) => n + s.distinctTokens, 0),
    bestTrade,
    worstTrade,
    longestHold,
    nfts,
    protocols,
    chainsUsed,
    winRate:
      totalTrades === 0 ? 0 : Math.round((profitableTrades / totalTrades) * 100),
    profitableTrades,
    totalTrades,
    realizedPnlUsd,
    peakValueUsd,
    peakDate: peak.peakDate,
  };
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function monthIndex(date: string): number {
  return MONTHS.indexOf(date.slice(0, 3));
}
