/**
 * Chain registry — every chain ChainWrapped can read.
 *
 * EVM chains (15) + Solana. Each EVM chain carries the config the stats
 * layer needs to probe it (cheap tx-count) and to fetch its 2026 history:
 *
 * - `source`: how history is fetched keyless —
 *   - "routescan": Routescan's Etherscan-format mirror (verified: ETH,
 *     Avalanche, Mantle). Nothing to sign up for.
 *   - "blockscout": the chain's public Blockscout explorer v2 API
 *     (verified: Optimism, Scroll, zkSync Era). Keyless, cursor-paged.
 *     Some Blockscout hosts sit behind Cloudflare and may 403 from
 *     datacenter IPs — the fetcher treats that as "unavailable" and the
 *     chain falls back to RPC-partial, never to invented numbers.
 *   - "rpc": no keyless history source at all — only the public RPC
 *     (tx count + balance). Stats are honest-partial (counts + balance
 *     real, everything else zero) and labelled as such.
 *   - "none": BSC — Blockscout is dead for it, dataseed logs are
 *     disabled, Etherscan V2 is paid-only. A BSCSCAN_API_KEY (or
 *     ETHERSCAN_API_KEY via V2 chainid 56) unlocks full history; without
 *     a key the wallet gets labelled sample data or honest zeros.
 * - `rpc`: public RPC for the activity probe (eth_getTransactionCount)
 *   and for balance / balanceOf reads. Robinhood's public RPC 403s from
 *   some networks — probe failure just means "unknown", never "zero".
 * - `coingeckoPlatform`: CoinGecko token_price platform id for that
 *   chain's ERC-20 prices (unpriced tokens value at $0 and are dropped
 *   from the top tokens, same as on Ethereum).
 * - `priceKey`: which native price to use (ETH for the L2s, MATIC, AVAX,
 *   XDAI, FTM, MNT, BNB, SOL).
 */
export type ChainId =
  | "bsc"
  | "ethereum"
  | "arbitrum"
  | "base"
  | "optimism"
  | "polygon"
  | "avalanche"
  | "linea"
  | "zksync"
  | "blast"
  | "mantle"
  | "scroll"
  | "gnosis"
  | "fantom"
  | "robinhood"
  | "solana";

export type EvmChainId = Exclude<ChainId, "solana">;
export type ChainFilter = "all" | ChainId;

export type EvmSource = "routescan" | "blockscout" | "rpc" | "none";

export interface ChainMeta {
  id: ChainId;
  name: string;
  short: string;
  symbol: string;
  color: string;
  gradient: [string, string];
}

export interface EvmChainConfig extends ChainMeta {
  /** narrows ChainMeta.id to the 15 EVM chains */
  id: EvmChainId;
  /** EVM chain id (0 for Solana — not an EVM chain). */
  chainNumeric: number;
  /** public RPC: activity probe + balance reads */
  rpc: string;
  /** keyless history source (see header) */
  source: EvmSource;
  /** Blockscout explorer host, when source is "blockscout" */
  blockscoutHost?: string;
  /** CoinGecko token_price platform id */
  coingeckoPlatform: string;
  /** key into the native-prices map */
  priceKey: string;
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
  arbitrum: {
    id: "arbitrum",
    name: "Arbitrum One",
    short: "ARB",
    symbol: "ETH",
    color: "#28A0F0",
    gradient: ["#28A0F0", "#213147"],
  },
  base: {
    id: "base",
    name: "Base",
    short: "BASE",
    symbol: "ETH",
    color: "#0052FF",
    gradient: ["#0052FF", "#00A6FF"],
  },
  optimism: {
    id: "optimism",
    name: "Optimism",
    short: "OP",
    symbol: "ETH",
    color: "#FF0420",
    gradient: ["#FF0420", "#FF6B6B"],
  },
  polygon: {
    id: "polygon",
    name: "Polygon",
    short: "MATIC",
    symbol: "MATIC",
    color: "#8247E5",
    gradient: ["#8247E5", "#2BBDF7"],
  },
  avalanche: {
    id: "avalanche",
    name: "Avalanche C-Chain",
    short: "AVAX",
    symbol: "AVAX",
    color: "#E84142",
    gradient: ["#E84142", "#FF8A8A"],
  },
  linea: {
    id: "linea",
    name: "Linea",
    short: "LINEA",
    symbol: "ETH",
    color: "#61DFFF",
    gradient: ["#61DFFF", "#1A6B8A"],
  },
  zksync: {
    id: "zksync",
    name: "zkSync Era",
    short: "ZK",
    symbol: "ETH",
    color: "#8C8DFC",
    gradient: ["#8C8DFC", "#4E529A"],
  },
  blast: {
    id: "blast",
    name: "Blast",
    short: "BLAST",
    symbol: "ETH",
    color: "#F5F500",
    gradient: ["#F5F500", "#FFA500"],
  },
  mantle: {
    id: "mantle",
    name: "Mantle",
    short: "MNT",
    symbol: "MNT",
    color: "#65B3AE",
    gradient: ["#65B3AE", "#2C6E68"],
  },
  scroll: {
    id: "scroll",
    name: "Scroll",
    short: "SCR",
    symbol: "ETH",
    color: "#EBCB97",
    gradient: ["#EBCB97", "#B98A4A"],
  },
  gnosis: {
    id: "gnosis",
    name: "Gnosis",
    short: "GNO",
    symbol: "xDAI",
    color: "#04795B",
    gradient: ["#04795B", "#2EC4A6"],
  },
  fantom: {
    id: "fantom",
    name: "Fantom",
    short: "FTM",
    symbol: "FTM",
    color: "#1969FF",
    gradient: ["#1969FF", "#6BA8FF"],
  },
  robinhood: {
    id: "robinhood",
    name: "Robinhood Chain",
    short: "HOOD",
    symbol: "ETH",
    color: "#00C805",
    gradient: ["#00C805", "#00A843"],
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

/** EVM-only config, in the order chains are probed (home chains first). */
export const EVM_CHAINS: EvmChainConfig[] = [
  {
    ...CHAINS.bsc,id: "bsc",
    chainNumeric: 56,
    rpc: "https://bsc-dataseed.binance.org",
    source: "none",
    coingeckoPlatform: "binance-smart-chain",
    priceKey: "BNB",
  },
  {
    ...CHAINS.ethereum,id: "ethereum",
    chainNumeric: 1,
    rpc: "https://ethereum-rpc.publicnode.com",
    source: "routescan",
    coingeckoPlatform: "ethereum",
    priceKey: "ETH",
  },
  {
    ...CHAINS.arbitrum,id: "arbitrum",
    chainNumeric: 42161,
    rpc: "https://arbitrum-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "arbitrum.blockscout.com",
    coingeckoPlatform: "arbitrum-one",
    priceKey: "ETH",
  },
  {
    ...CHAINS.base,id: "base",
    chainNumeric: 8453,
    rpc: "https://base-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "base.blockscout.com",
    coingeckoPlatform: "base",
    priceKey: "ETH",
  },
  {
    ...CHAINS.optimism,id: "optimism",
    chainNumeric: 10,
    rpc: "https://optimism-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "optimism.blockscout.com",
    coingeckoPlatform: "optimistic-ethereum",
    priceKey: "ETH",
  },
  {
    ...CHAINS.polygon,id: "polygon",
    chainNumeric: 137,
    rpc: "https://polygon-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "polygon.blockscout.com",
    coingeckoPlatform: "polygon-pos",
    priceKey: "MATIC",
  },
  {
    ...CHAINS.avalanche,id: "avalanche",
    chainNumeric: 43114,
    rpc: "https://avalanche-c-chain-rpc.publicnode.com",
    source: "routescan",
    coingeckoPlatform: "avalanche",
    priceKey: "AVAX",
  },
  {
    ...CHAINS.linea,id: "linea",
    chainNumeric: 59144,
    rpc: "https://linea-rpc.publicnode.com",
    source: "rpc",
    coingeckoPlatform: "linea",
    priceKey: "ETH",
  },
  {
    ...CHAINS.zksync,id: "zksync",
    chainNumeric: 324,
    rpc: "https://zksync-era-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "zksync.blockscout.com",
    coingeckoPlatform: "zksync",
    priceKey: "ETH",
  },
  {
    ...CHAINS.blast,id: "blast",
    chainNumeric: 81457,
    rpc: "https://blast-rpc.publicnode.com",
    source: "rpc",
    coingeckoPlatform: "blast",
    priceKey: "ETH",
  },
  {
    ...CHAINS.mantle,id: "mantle",
    chainNumeric: 5000,
    rpc: "https://mantle-rpc.publicnode.com",
    source: "routescan",
    coingeckoPlatform: "mantle",
    priceKey: "MNT",
  },
  {
    ...CHAINS.scroll,id: "scroll",
    chainNumeric: 534352,
    rpc: "https://scroll-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "scroll.blockscout.com",
    coingeckoPlatform: "scroll",
    priceKey: "ETH",
  },
  {
    ...CHAINS.gnosis,id: "gnosis",
    chainNumeric: 100,
    rpc: "https://gnosis-rpc.publicnode.com",
    source: "blockscout",
    blockscoutHost: "gnosis.blockscout.com",
    coingeckoPlatform: "xdai",
    priceKey: "XDAI",
  },
  {
    ...CHAINS.fantom,id: "fantom",
    chainNumeric: 250,
    rpc: "https://rpcapi.fantom.network",
    source: "rpc",
    coingeckoPlatform: "fantom",
    priceKey: "FTM",
  },
  {
    ...CHAINS.robinhood,id: "robinhood",
    chainNumeric: 4663,
    rpc: "https://rpc.mainnet.chain.robinhood.com",
    source: "blockscout",
    blockscoutHost: "robinhoodchain.blockscout.com",
    coingeckoPlatform: "robinhood-chain",
    priceKey: "ETH",
  },
];

export const EVM_CHAIN_BY_ID: Record<EvmChainId, EvmChainConfig> = Object.fromEntries(
  EVM_CHAINS.map((c) => [c.id, c]),
) as Record<EvmChainId, EvmChainConfig>;

/** All chain ids, in the order the UI lists them. */
export const ALL_CHAIN_IDS: ChainId[] = [
  ...EVM_CHAINS.map((c) => c.id),
  "solana",
];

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
