export type ChainId = "bsc" | "ethereum" | "solana";
export type ChainFilter = "all" | ChainId;

export interface ChainMeta {
  id: ChainId;
  name: string;
  short: string;
  symbol: string;
  color: string;
  gradient: [string, string];
}

export const CHAINS: Record<ChainId, ChainMeta> = {
  bsc: {
    id: "bsc",
    name: "BNB Smart Chain",
    short: "BSC",
    symbol: "BNB",
    color: "#F0B90B",
    gradient: ["#F0B90B", "#E67E22"],
  },
  ethereum: {
    id: "ethereum",
    name: "Ethereum",
    short: "ETH",
    symbol: "ETH",
    color: "#627EEA",
    gradient: ["#627EEA", "#8A5CF6"],
  },
  solana: {
    id: "solana",
    name: "Solana",
    short: "SOL",
    symbol: "SOL",
    color: "#14F195",
    gradient: ["#9945FF", "#14F195"],
  },
};

export interface TopToken {
  symbol: string;
  name: string;
  volumeUsd: number;
  color: string;
}

export interface Trade {
  pair: string;
  token: string;
  pnlUsd: number;
  pnlPct: number;
  date: string;
}

export interface ChainStats {
  chain: ChainId;
  /** native address used on this chain (demo wallet) */
  address: string;
  txCount: number;
  activeDays: number;
  firstTxDate: string;
  feesNative: number;
  feesUsd: number;
  volumeUsd: number;
  mostActiveMonth: string;
  mostActiveMonthTxns: number;
  mostActiveDay: string;
  mostActiveDayTxns: number;
  topTokens: TopToken[];
  distinctTokens: number;
  bestTrade: Trade;
  worstTrade: Trade;
  longestHold: { symbol: string; days: number; bought: string; stillHeld: boolean };
  nfts: { count: number; collections: number; topCollection: string; topCollectionCount: number };
  protocols: string[];
  winRate: number;
  profitableTrades: number;
  totalTrades: number;
  realizedPnlUsd: number;
  peakValueUsd: number;
  peakDate: string;
}

/** One wallet's full year, across every chain it touched. */
export interface WalletYear {
  year: number;
  /** display address (EVM) */
  address: string;
  chains: ChainStats[];
}

export interface AggregatedStats {
  label: string;
  chainIds: ChainId[];
  address: string;
  txCount: number;
  activeDays: number;
  firstTxDate: string;
  feesUsd: number;
  feeBreakdown: { chain: ChainId; native: number; symbol: string; usd: number }[];
  volumeUsd: number;
  mostActiveMonth: string;
  mostActiveMonthTxns: number;
  mostActiveDay: string;
  mostActiveDayTxns: number;
  topTokens: TopToken[];
  distinctTokens: number;
  bestTrade: Trade;
  worstTrade: Trade;
  longestHold: ChainStats["longestHold"];
  nfts: { count: number; collections: number; topCollection: string; topCollectionCount: number };
  protocols: string[];
  chainsUsed: ChainId[];
  winRate: number;
  profitableTrades: number;
  totalTrades: number;
  realizedPnlUsd: number;
  peakValueUsd: number;
  peakDate: string;
}
