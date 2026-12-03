/**
 * Real wallet data — keyless first, keys unlock the rest.
 *
 * EVM history sources, in preference order per chain (see types.ts):
 * 1. Etherscan V2 (api.etherscan.io/v2, chainid param) — when
 *    ETHERSCAN_API_KEY is set. Covers Ethereum, BSC and the L2s.
 * 2. BscScan API — when BSCSCAN_API_KEY is set (BSC only).
 * 3. Routescan's Etherscan-format mirror, keyless — verified for
 *    Ethereum, Avalanche, Mantle. It does NOT index BSC, Arbitrum,
 *    Base, Optimism, Polygon, Linea, zkSync, Blast, Scroll, Gnosis,
 *    Fantom or Robinhood (all answer "chain not supported").
 * 4. Blockscout v2 API, keyless — verified for Optimism, Scroll,
 *    zkSync Era (and Ethereum). Some Blockscout hosts sit behind
 *    Cloudflare and 403 from datacenter IPs (Arbitrum, Base, Polygon,
 *    Gnosis, Robinhood from this VM) — a 403 is treated as
 *    "unavailable", never as zero activity.
 * 5. Public RPC only — tx count + balance are real, everything else
 *    is honest zero, source "partial" (Linea, Blast, Fantom today).
 * 6. BSC with no key: NO keyless history exists (verified Dec 2026),
 *    so the wallet gets labelled sample data (if genuinely active
 *    elsewhere) or honest zeros. Never silently mock as real.
 *
 * Solana: public RPC for counts/activity/balance; full tx bodies are
 * rate-limited keyless, so fees/volume/tokens/NFTs stay zero unless
 * HELIUS_API_KEY is set, which unlocks Helius parsed history.
 *
 * Auto-detect: for an EVM address every EVM chain is probed first with
 * one cheap eth_getTransactionCount call. Only chains with activity get
 * a full fetch. The response lists `activeChains` ordered by 2026
 * activity so the UI can surface exactly the chains the wallet lives
 * on, most active first.
 *
 * Everything is approximate where the keyless data forces it to be:
 * trade P&L is net token flow valued at CURRENT prices (no free
 * historical per-trade prices exist keyless), portfolio peak is the
 * latest known balance value. The code says so wherever it does it —
 * nothing here pretends to be exact.
 */
import type { ChainId, ChainStats, EvmChainConfig, EvmChainId, TopToken, Trade } from "./types";
import { CHAINS, EVM_CHAINS, EVM_CHAIN_BY_ID } from "./types";
import { DEMO_WALLET } from "./mockData";

export const YEAR = 2026;
export const YEAR_START_S = Math.floor(Date.UTC(YEAR, 0, 1) / 1000);
export const YEAR_START_MS = YEAR_START_S * 1000;
/** First Ethereum block of 2026 (~24.1M); mirror paging starts here. */
const START_BLOCK_2026 = 24100000;

const SOL_RPC = "https://api.mainnet-beta.solana.com";
const COINGECKO = "https://api.coingecko.com/api/v3";
const HELIUS_API = "https://api.helius.xyz/v0";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

export type AddressKind = "evm" | "solana" | null;
export type ChainSource = "real" | "sample" | "zero" | "partial";

export interface WalletYearResult {
  year: number;
  address: string;
  kind: AddressKind;
  chains: ChainStats[];
  sources: Record<ChainId, ChainSource>;
  /** human-readable reason when a chain could not be read for real */
  notes: Partial<Record<ChainId, string>>;
  /** chains with real 2026 activity, most active first */
  activeChains: ChainId[];
}

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

export function detectAddressKind(raw: string): AddressKind {
  const a = raw.trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(a)) return "evm";
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) return "solana";
  return null;
}

function fetchJson(
  url: string,
  init: RequestInit = {},
  timeoutMs = 12000,
): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  return fetch(url, { ...init, signal: ctrl.signal })
    .then(async (r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} from ${url}`);
      return (await r.json()) as unknown;
    })
    .finally(() => clearTimeout(t));
}

async function rpcCall(
  url: string,
  method: string,
  params: unknown[],
  timeoutMs = 12000,
): Promise<unknown> {
  const out = await fetchJson(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    },
    timeoutMs,
  );
  const res = out as { result?: unknown; error?: { message?: string } };
  if (res.error) throw new Error(`RPC ${method}: ${res.error.message ?? "error"}`);
  return res.result;
}

/** Race a promise against a hard per-chain deadline. */
function withDeadline<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, rej) =>
      setTimeout(() => rej(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

function fmtDay(tsMs: number): string {
  const d = new Date(tsMs);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
function fmtMonth(tsMs: number): string {
  return MONTHS[new Date(tsMs).getUTCMonth()];
}
function dayKey(tsMs: number): string {
  return new Date(tsMs).toISOString().slice(0, 10);
}
function monthKey(tsMs: number): string {
  return new Date(tsMs).toISOString().slice(0, 7);
}

function shortAddr(a: string): string {
  return a.length <= 13 ? a : `${a.slice(0, 6)}…${a.slice(-4)}`;
}

const TOKEN_COLORS = ["#FFB020", "#FF7A1A", "#F2C200"];

/* ------------------------------------------------------------------ */
/* prices (CoinGecko, no key)                                          */
/* ------------------------------------------------------------------ */

const PRICE_IDS: Record<string, string> = {
  BNB: "binancecoin",
  ETH: "ethereum",
  SOL: "solana",
  MATIC: "matic-network",
  AVAX: "avalanche-2",
  XDAI: "xdai",
  FTM: "fantom",
  MNT: "mantle",
};

let priceCache: { at: number; data: Record<string, number> } | null = null;

export async function getNativePrices(): Promise<Record<string, number>> {
  const now = Date.now();
  if (priceCache && now - priceCache.at < 5 * 60 * 1000) return priceCache.data;
  const out: Record<string, number> = { BNB: 0, ETH: 0, SOL: 0, MATIC: 0, AVAX: 0, XDAI: 0, FTM: 0, MNT: 0 };
  try {
    const ids = Object.values(PRICE_IDS).join(",");
    const j = (await fetchJson(
      `${COINGECKO}/simple/price?ids=${ids}&vs_currencies=usd`,
      {},
      8000,
    )) as Record<string, { usd?: number }>;
    for (const [sym, id] of Object.entries(PRICE_IDS)) out[sym] = j[id]?.usd ?? 0;
  } catch {
    // prices stay 0 — USD figures degrade to 0 rather than failing the route
  }
  priceCache = { at: now, data: out };
  return out;
}

/** Current USD price per ERC-20 contract on one chain (batched, one call). */
async function getTokenPrices(
  platform: string,
  contracts: string[],
): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const list = [...new Set(contracts.map((c) => c.toLowerCase()))].slice(0, 20);
  if (list.length === 0) return out;
  try {
    const j = (await fetchJson(
      `${COINGECKO}/simple/token_price/${platform}?contract_addresses=${list.join(",")}&vs_currencies=usd`,
      {},
      8000,
    )) as Record<string, { usd?: number }>;
    for (const [k, v] of Object.entries(j)) out[k.toLowerCase()] = v.usd ?? 0;
  } catch {
    // unknown platform or unpriced tokens stay absent (= treated as $0)
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* zero / sample stats                                                 */
/* ------------------------------------------------------------------ */

export function emptyChainStats(chain: ChainId, address: string): ChainStats {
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

function mockChainStats(chain: ChainId, address: string): ChainStats {
  const found = DEMO_WALLET.chains.find((c) => c.chain === chain);
  if (!found) return emptyChainStats(chain, address);
  return { ...found, address };
}

/* ------------------------------------------------------------------ */
/* shared EVM stats math — one function, every EVM chain               */
/* ------------------------------------------------------------------ */

export interface NormTx {
  hash: string;
  from: string;
  to: string | null;
  /** native value, wei as a decimal string */
  valueWei: string;
  gasUsed: string;
  gasPrice: string;
  tsMs: number;
}

export interface NormErc20 {
  hash: string;
  from: string;
  to: string;
  /** raw token amount (smallest unit) */
  valueRaw: string;
  contract: string;
  symbol: string;
  name: string;
  decimals: number;
  tsMs: number;
}

export interface NormErc721 {
  hash: string;
  from: string;
  to: string;
  contract: string;
  name: string;
  tsMs: number;
}

const KNOWN_PROTOCOLS: Record<string, string> = {
  "0x7a250d5630b4cf539739df2c5dacb4c659f2488d": "Uniswap V2",
  "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45": "Uniswap V3",
  "0x1111111254fb6c44bac0bed2854e76f90643097d": "1inch",
  "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e6": "Aave",
  "0xae7ab96520de3a18e5e111b5eaab095312d7fe84": "Lido",
  "0x00000000006cee721b8e3c39b5b0f2a5d7c5b5b5b": "Seaport",
  "0x00000000000000adc04c56bf30ac9d3c0abf3bc": "Blur",
  "0xdef1c0ded9bec7f1a1670819833240f027b4eff": "0x",
  "0x3fc91a3afd70395cd496c647d5a6cc9d4b2b7fad": "Uniswap",
};

/**
 * Turn normalized 2026 history into ChainStats. Shared by the Routescan,
 * Blockscout and keyed fetchers — the math is identical, only the source
 * of the rows differs.
 */
async function computeEvmStats(
  cfg: EvmChainConfig,
  address: string,
  txs: NormTx[],
  erc20: NormErc20[],
  erc721: NormErc721[],
  prices: Record<string, number>,
): Promise<ChainStats> {
  const lower = address.toLowerCase();
  const nativePrice = prices[cfg.priceKey] || 0;
  const native = cfg.symbol;

  const sent = txs.filter((t) => t.from.toLowerCase() === lower);
  let feesWei = BigInt(0);
  for (const t of sent) {
    try {
      feesWei += BigInt(t.gasUsed ?? "0") * BigInt(t.gasPrice ?? "0");
    } catch {
      // skip malformed
    }
  }
  const feesNative = Number(feesWei) / 1e18;

  let nativeVolume = 0;
  for (const t of txs) {
    try {
      nativeVolume += Number(BigInt(t.valueWei)) / 1e18;
    } catch {
      // skip
    }
  }

  const months = new Map<string, number>();
  const days = new Map<string, number>();
  let firstTs = Infinity;
  const protocols = new Set<string>();
  for (const t of txs) {
    const ms = t.tsMs;
    months.set(monthKey(ms), (months.get(monthKey(ms)) ?? 0) + 1);
    days.set(dayKey(ms), (days.get(dayKey(ms)) ?? 0) + 1);
    if (ms < firstTs) firstTs = ms;
    const to = (t.to ?? "").toLowerCase();
    if (KNOWN_PROTOCOLS[to]) protocols.add(KNOWN_PROTOCOLS[to]);
  }
  const bestMonth = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestDay = [...days.entries()].sort((a, b) => b[1] - a[1])[0];

  // --- ERC-20 flows: token flows, trades, top tokens ---
  const contracts = [...new Set(erc20.map((t) => t.contract))];
  const tokenPrices = await getTokenPrices(cfg.coingeckoPlatform, contracts);

  interface TokenFlow {
    symbol: string;
    name: string;
    contract: string;
    inUsd: number;
    outUsd: number;
    firstInMs: number;
    lastMs: number;
    count: number;
  }
  const flows = new Map<string, TokenFlow>();
  for (const t of erc20) {
    const key = t.contract.toLowerCase();
    const amount = Number(t.valueRaw) / 10 ** t.decimals;
    const price = tokenPrices[key] ?? 0;
    const usd = amount * price;
    const ms = t.tsMs;
    const f = flows.get(key) ?? {
      symbol: (t.symbol ?? shortAddr(t.contract)).toUpperCase(),
      name: t.name ?? t.symbol ?? shortAddr(t.contract),
      contract: t.contract,
      inUsd: 0,
      outUsd: 0,
      firstInMs: Infinity,
      lastMs: 0,
      count: 0,
    };
    if (t.to.toLowerCase() === lower) {
      f.inUsd += usd;
      if (ms < f.firstInMs) f.firstInMs = ms;
    }
    if (t.from.toLowerCase() === lower) f.outUsd += usd;
    if (ms > f.lastMs) f.lastMs = ms;
    f.count++;
    flows.set(key, f);
  }

  // Rank by USD volume; unpriced spam tokens (volume $0) are dropped
  // entirely — a $0 bar means nothing on the slide. Only priced
  // tokens make the top 3.
  const pricedTokens = [...flows.values()]
    .map((f) => ({
      symbol: f.symbol,
      name: f.name,
      volumeUsd: Math.round(f.inUsd + f.outUsd),
      count: f.count,
      color: TOKEN_COLORS[0],
    }))
    .sort((a, b) => b.volumeUsd - a.volumeUsd || b.count - a.count);
  const rankedTokens = pricedTokens.filter((t) => t.volumeUsd > 0);
  const topTokens: TopToken[] = rankedTokens
    .slice(0, 3)
    .map((t, i) => ({ symbol: t.symbol, name: t.name, volumeUsd: t.volumeUsd, color: TOKEN_COLORS[i] }));
  if (nativeVolume > 0) {
    const nativeVol = Math.round(nativeVolume * nativePrice);
    const nativeEntry: TopToken = { symbol: native, name: CHAINS[cfg.id].name, volumeUsd: nativeVol, color: TOKEN_COLORS[0] };
    const merged = [nativeEntry, ...topTokens.filter((t) => t.symbol !== native)]
      .sort((a, b) => b.volumeUsd - a.volumeUsd)
      .slice(0, 3)
      .map((t, i) => ({ ...t, color: TOKEN_COLORS[i] }));
    topTokens.splice(0, topTokens.length, ...merged);
  }

  // Trades = tokens with both buys and sells, P&L = net flow at current prices.
  const traded = [...flows.values()].filter((f) => f.inUsd > 0 && f.outUsd > 0);
  const tradeRows = traded.map((f) => {
    const pnl = f.outUsd - f.inUsd;
    const pct = f.inUsd > 0 ? (pnl / f.inUsd) * 100 : 0;
    return { symbol: f.symbol, pnl, pct, dateMs: f.lastMs };
  });
  const profitable = tradeRows.filter((t) => t.pnl > 0).length;
  const realizedPnl = tradeRows.reduce((n, t) => n + t.pnl, 0);
  const best = tradeRows.sort((a, b) => b.pnl - a.pnl)[0];
  const worst = tradeRows.sort((a, b) => a.pnl - b.pnl)[0];
  const bestTrade: Trade = best
    ? { pair: `${best.symbol} / ${native}`, token: best.symbol, pnlUsd: Math.round(best.pnl), pnlPct: Math.round(best.pct), date: fmtDay(best.dateMs) }
    : { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" };
  const worstTrade: Trade = worst
    ? { pair: `${worst.symbol} / ${native}`, token: worst.symbol, pnlUsd: Math.round(worst.pnl), pnlPct: Math.round(worst.pct), date: fmtDay(worst.dateMs) }
    : { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" };

  // Longest hold: earliest first-in token, still-held check via balanceOf.
  let longestHold: ChainStats["longestHold"] = {
    symbol: native,
    days: 0,
    bought: "—",
    stillHeld: false,
  };
  const held = [...flows.values()]
    .filter((f) => f.firstInMs !== Infinity)
    .sort((a, b) => a.firstInMs - b.firstInMs)[0];
  if (held) {
    const days = Math.floor((Date.now() - held.firstInMs) / 86400000);
    let stillHeld = Date.now() - held.lastMs < 90 * 86400000;
    try {
      const bal = (await rpcCall(
        cfg.rpc,
        "eth_call",
        [
          {
            to: held.contract,
            data: `0x70a08231000000000000000000000000${lower.slice(2)}`,
          },
          "latest",
        ],
        6000,
      )) as string;
      stillHeld = BigInt(bal ?? "0x0") > BigInt(0);
    } catch {
      // keep the recency heuristic
    }
    longestHold = {
      symbol: held.symbol,
      days,
      bought: fmtDay(held.firstInMs),
      stillHeld,
    };
  }

  // --- ERC-721: NFTs received ---
  const yNft = erc721.filter((t) => t.to.toLowerCase() === lower);
  const nftByCollection = new Map<string, { count: number; name: string }>();
  for (const t of yNft) {
    const cur = nftByCollection.get(t.contract) ?? { count: 0, name: t.name ?? shortAddr(t.contract) };
    cur.count++;
    if (t.name) cur.name = t.name;
    nftByCollection.set(t.contract, cur);
  }
  const topNft = [...nftByCollection.entries()].sort((a, b) => b[1].count - a[1].count)[0];

  // --- current balance = latest known portfolio value (labelled peak) ---
  let peakValueUsd = 0;
  try {
    const bal = (await rpcCall(cfg.rpc, "eth_getBalance", [address, "latest"], 6000)) as string;
    peakValueUsd = (Number(BigInt(bal)) / 1e18) * nativePrice;
  } catch {
    // leave 0
  }

  const volumeUsd =
    Math.round(nativeVolume * nativePrice) +
    Math.round([...flows.values()].reduce((n, f) => n + f.inUsd + f.outUsd, 0));

  return {
    chain: cfg.id,
    address,
    txCount: txs.length,
    activeDays: days.size,
    firstTxDate: firstTs === Infinity ? "—" : fmtDay(firstTs),
    feesNative: Math.round(feesNative * 1e6) / 1e6,
    feesUsd: Math.round(feesNative * nativePrice),
    volumeUsd,
    mostActiveMonth: bestMonth ? fmtMonth(Date.parse(`${bestMonth[0]}-01T00:00:00Z`)) : "—",
    mostActiveMonthTxns: bestMonth?.[1] ?? 0,
    mostActiveDay: bestDay ? fmtDay(Date.parse(`${bestDay[0]}T00:00:00Z`)) : "—",
    mostActiveDayTxns: bestDay?.[1] ?? 0,
    topTokens,
    distinctTokens: flows.size + (nativeVolume > 0 ? 1 : 0),
    bestTrade,
    worstTrade,
    longestHold,
    nfts: {
      count: yNft.length,
      collections: nftByCollection.size,
      topCollection: topNft ? topNft[1].name : "—",
      topCollectionCount: topNft?.[1].count ?? 0,
    },
    protocols: [...protocols].slice(0, 8),
    winRate: tradeRows.length === 0 ? 0 : Math.round((profitable / tradeRows.length) * 100),
    profitableTrades: profitable,
    totalTrades: tradeRows.length,
    realizedPnlUsd: Math.round(realizedPnl),
    peakValueUsd: Math.round(peakValueUsd),
    peakDate: fmtDay(Date.now()),
  };
}

/* ------------------------------------------------------------------ */
/* Etherscan-format mirror (Routescan / Etherscan V2 / BscScan)        */
/* ------------------------------------------------------------------ */

interface MirrorTx {
  hash: string;
  from: string;
  to: string | null;
  value: string;
  timeStamp: string;
  timestamp?: string;
  gasUsed?: string;
  gasPrice?: string;
  blockNumber: string;
}

interface MirrorErc20 {
  hash: string;
  from: string;
  to: string;
  value: string;
  timeStamp: string;
  timestamp?: string;
  contractAddress: string;
  tokenSymbol?: string;
  tokenName?: string;
  tokenDecimal?: string;
}

interface MirrorErc721 {
  hash: string;
  from: string;
  to: string;
  timeStamp: string;
  timestamp?: string;
  contractAddress: string;
  tokenName?: string;
}

/** Mirror timestamps are unix seconds (Etherscan style) or ISO (Routescan v2). */
function mirrorTsMs(item: { timestamp?: string; timeStamp?: string }): number {
  if (item.timestamp) return Date.parse(item.timestamp);
  if (item.timeStamp) return Number(item.timeStamp) * 1000;
  return NaN;
}

/**
 * Parallel paging over an Etherscan-format mirror, oldest first from
 * just before 2026 (sort=asc, startblock ~24.1M) — the year is read
 * from January forward, so the busiest month and the NFT count reflect
 * the whole year as far as the page cap reaches. Pages are independent,
 * so they are fetched in waves of 5; stops on a short page. `extra`
 * carries key/chainid params for the keyed mirrors (Etherscan V2,
 * BscScan).
 */
async function mirrorPages<T extends { hash?: string }>(
  base: string,
  action: string,
  address: string,
  limit: number,
  maxPages: number,
  extra = "",
): Promise<{ items: T[]; truncated: boolean }> {
  const all: T[] = [];
  const seen = new Set<string>();
  let truncated = false;
  const wave = 5;
  for (let start = 1; start <= maxPages; start += wave) {
    const pages = Array.from(
      { length: Math.min(wave, maxPages - start + 1) },
      (_, i) => start + i,
    );
    const results = await Promise.all(
      pages.map(async (page) => {
        const url =
          `${base}?module=account&action=${action}&address=${address}` +
          `&startblock=${START_BLOCK_2026}&endblock=99999999&page=${page}&offset=${limit}&sort=asc${extra}`;
        const j = (await fetchJson(url, {}, 15000)) as {
          status?: string;
          result?: T[] | string;
        };
        if (j.status !== "1" || !Array.isArray(j.result)) return [] as T[];
        return j.result;
      }),
    );
    let shortPage = false;
    for (const items of results) {
      if (items.length < limit) shortPage = true;
      for (const it of items) {
        const key = (it as { hash?: string }).hash ?? JSON.stringify(it);
        if (!seen.has(key)) {
          seen.add(key);
          all.push(it);
        }
      }
    }
    if (shortPage) break;
    if (start + wave > maxPages) truncated = true;
  }
  return { items: all, truncated };
}

/** Mirror base URL for a chain: keyed Etherscan V2 wins, then Routescan. */
function mirrorBaseFor(cfg: EvmChainConfig): { base: string; extra: string } | null {
  const ethKey = process.env.ETHERSCAN_API_KEY;
  if (ethKey) {
    return {
      base: "https://api.etherscan.io/v2/api",
      extra: `&chainid=${cfg.chainNumeric}&apikey=${encodeURIComponent(ethKey)}`,
    };
  }
  if (cfg.source === "routescan") {
    return {
      base: `https://api.routescan.io/v2/network/mainnet/evm/${cfg.chainNumeric}/etherscan/api`,
      extra: "",
    };
  }
  return null;
}

async function fetchEvmStatsMirror(
  cfg: EvmChainConfig,
  address: string,
  prices: Record<string, number>,
  base: string,
  extra: string,
): Promise<{ stats: ChainStats; truncated: boolean }> {
  const { items: txs, truncated } = await mirrorPages<MirrorTx>(base, "txlist", address, 100, 30, extra);
  const yTxs = txs.filter((t) => mirrorTsMs(t) >= YEAR_START_MS);
  const { items: erc20 } = await mirrorPages<MirrorErc20>(base, "tokentx", address, 100, 10, extra);
  const yErc20 = erc20.filter((t) => mirrorTsMs(t) >= YEAR_START_MS);
  const { items: erc721 } = await mirrorPages<MirrorErc721>(base, "tokennfttx", address, 100, 10, extra);
  const yNft = erc721.filter((t) => mirrorTsMs(t) >= YEAR_START_MS);

  const stats = await computeEvmStats(
    cfg,
    address,
    yTxs.map((t) => ({
      hash: t.hash,
      from: t.from,
      to: t.to,
      valueWei: t.value,
      gasUsed: t.gasUsed ?? "0",
      gasPrice: t.gasPrice ?? "0",
      tsMs: mirrorTsMs(t),
    })),
    yErc20.map((t) => ({
      hash: t.hash,
      from: t.from,
      to: t.to,
      valueRaw: t.value,
      contract: t.contractAddress,
      symbol: t.tokenSymbol ?? "",
      name: t.tokenName ?? "",
      decimals: Number(t.tokenDecimal ?? 18),
      tsMs: mirrorTsMs(t),
    })),
    yNft.map((t) => ({
      hash: t.hash,
      from: t.from,
      to: t.to,
      contract: t.contractAddress,
      name: t.tokenName ?? "",
      tsMs: mirrorTsMs(t),
    })),
    prices,
  );
  return { stats, truncated };
}

/* ------------------------------------------------------------------ */
/* Blockscout v2 (Optimism, Scroll, zkSync Era, Arbitrum, Base, …)    */
/* ------------------------------------------------------------------ */

interface BsTx {
  hash: string;
  timestamp: string;
  value: string;
  gas_used?: string;
  gas_price?: string;
  fee?: { value?: string };
  status: string;
  from: { hash: string };
  to: { hash: string } | null;
}

interface BsTransfer {
  transaction_hash: string;
  timestamp: string;
  token: { address: string; symbol?: string; name?: string; decimals?: string; type?: string };
  total: { value: string };
  from: { hash: string };
  to: { hash: string };
}

/**
 * Cursor paging over a Blockscout v2 list endpoint. Items arrive newest
 * first; stops once a page is entirely older than 2026. Small delay
 * between pages — these are shared public explorers.
 */
async function blockscoutPages<T extends { timestamp?: string }>(
  host: string,
  path: string,
  maxPages: number,
): Promise<T[]> {
  const out: T[] = [];
  let query = "";
  for (let page = 0; page < maxPages; page++) {
    const url = `https://${host}/api/v2${path}${query}`;
    const j = (await fetchJson(url, {}, 15000)) as {
      items?: T[];
      next_page_params?: Record<string, unknown> | null;
    };
    const items = j.items ?? [];
    if (items.length === 0) break;
    let allOld = true;
    for (const it of items) {
      const ms = it.timestamp ? Date.parse(it.timestamp) : NaN;
      if (ms >= YEAR_START_MS) allOld = false;
      out.push(it);
    }
    const next = j.next_page_params;
    if (!next || allOld) break;
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== null && v !== undefined) params.set(k, String(v));
    }
    query = `?${params.toString()}`;
    await new Promise((r) => setTimeout(r, 150));
  }
  return out;
}

async function fetchEvmStatsBlockscout(
  cfg: EvmChainConfig,
  address: string,
  prices: Record<string, number>,
): Promise<{ stats: ChainStats; truncated: boolean }> {
  const host = cfg.blockscoutHost as string;
  const [txItems, erc20Items, erc721Items] = await Promise.all([
    blockscoutPages<BsTx>(host, `/addresses/${address}/transactions`, 40),
    blockscoutPages<BsTransfer>(host, `/addresses/${address}/token-transfers?type=ERC-20`, 10),
    blockscoutPages<BsTransfer>(host, `/addresses/${address}/token-transfers?type=ERC-721`, 4),
  ]);
  const yTxs = txItems.filter((t) => Date.parse(t.timestamp) >= YEAR_START_MS);
  const yErc20 = erc20Items.filter((t) => Date.parse(t.timestamp) >= YEAR_START_MS);
  const yNft = erc721Items.filter((t) => Date.parse(t.timestamp) >= YEAR_START_MS);

  const stats = await computeEvmStats(
    cfg,
    address,
    yTxs.map((t) => ({
      hash: t.hash,
      from: t.from.hash,
      to: t.to?.hash ?? null,
      valueWei: t.value,
      gasUsed: t.gas_used ?? "0",
      gasPrice: t.gas_price ?? "0",
      tsMs: Date.parse(t.timestamp),
    })),
    yErc20.map((t) => ({
      hash: t.transaction_hash,
      from: t.from.hash,
      to: t.to.hash,
      valueRaw: t.total.value,
      contract: t.token.address,
      symbol: t.token.symbol ?? "",
      name: t.token.name ?? "",
      decimals: Number(t.token.decimals ?? 18),
      tsMs: Date.parse(t.timestamp),
    })),
    yNft.map((t) => ({
      hash: t.transaction_hash,
      from: t.from.hash,
      to: t.to.hash,
      contract: t.token.address,
      name: t.token.name ?? "",
      tsMs: Date.parse(t.timestamp),
    })),
    prices,
  );
  return { stats, truncated: txItems.length >= 40 * 50 };
}

/* ------------------------------------------------------------------ */
/* RPC-only partial (tx count + balance real, the rest honest zero)    */
/* ------------------------------------------------------------------ */

async function fetchEvmStatsRpcPartial(
  cfg: EvmChainConfig,
  address: string,
  prices: Record<string, number>,
): Promise<ChainStats> {
  const nativePrice = prices[cfg.priceKey] || 0;
  let txCount = 0;
  let balanceUsd = 0;
  let countOk = false;
  let balanceOk = false;
  try {
    const count = (await rpcCall(cfg.rpc, "eth_getTransactionCount", [address, "latest"], 8000)) as string;
    txCount = parseInt(count, 16);
    countOk = true;
  } catch {
    // fall through to the honesty check below
  }
  try {
    const bal = (await rpcCall(cfg.rpc, "eth_getBalance", [address, "latest"], 8000)) as string;
    balanceUsd = (Number(BigInt(bal)) / 1e18) * nativePrice;
    balanceOk = true;
  } catch {
    // fall through to the honesty check below
  }
  if (!countOk && !balanceOk) {
    // Both RPC calls failed — the chain is unreachable, not empty.
    // Throw so the caller records "could not reach" instead of a
    // partial row whose counts claim to be real but are zeros.
    throw new Error(`Could not reach ${cfg.name} RPC (${cfg.rpc})`);
  }
  const s = emptyChainStats(cfg.id, address);
  s.txCount = txCount;
  s.peakValueUsd = Math.round(balanceUsd);
  s.peakDate = fmtDay(Date.now());
  return s;
}

/* ------------------------------------------------------------------ */
/* EVM dispatcher — keys first, then the chain's keyless source        */
/* ------------------------------------------------------------------ */

export interface EvmFetchOutcome {
  stats: ChainStats | null;
  /** "full" history was read; "partial" = counts+balance only */
  detail: "full" | "partial";
  truncated?: boolean;
}

async function fetchEvmChain(
  cfg: EvmChainConfig,
  address: string,
  prices: Record<string, number>,
): Promise<EvmFetchOutcome> {
  // BSC: BscScan key, else Etherscan V2 chainid 56, else unavailable.
  if (cfg.id === "bsc") {
    const bscKey = process.env.BSCSCAN_API_KEY;
    if (bscKey) {
      const { stats, truncated } = await fetchEvmStatsMirror(
        cfg, address, prices,
        "https://api.bscscan.com/api",
        `&apikey=${encodeURIComponent(bscKey)}`,
      );
      return { stats, detail: "full", truncated };
    }
    const ethKey = process.env.ETHERSCAN_API_KEY;
    if (ethKey) {
      const { stats, truncated } = await fetchEvmStatsMirror(
        cfg, address, prices,
        "https://api.etherscan.io/v2/api",
        `&chainid=56&apikey=${encodeURIComponent(ethKey)}`,
      );
      return { stats, detail: "full", truncated };
    }
    return { stats: null, detail: "partial" };
  }

  const mirror = mirrorBaseFor(cfg);
  if (mirror) {
    try {
      const { stats, truncated } = await fetchEvmStatsMirror(cfg, address, prices, mirror.base, mirror.extra);
      return { stats, detail: "full", truncated };
    } catch {
      // Mirror down — fall through to RPC partial rather than zero.
    }
  }
  if (cfg.source === "blockscout" && cfg.blockscoutHost) {
    try {
      const { stats, truncated } = await fetchEvmStatsBlockscout(cfg, address, prices);
      return { stats, detail: "full", truncated };
    } catch {
      // Blockscout 403s from some networks (Cloudflare) — fall through
      // to RPC partial rather than zero.
    }
  }
  // RPC-only chains (Linea, Blast, Fantom today), and any chain whose
  // history source failed above.
  const stats = await fetchEvmStatsRpcPartial(cfg, address, prices);
  return { stats, detail: "partial" };
}

/* ------------------------------------------------------------------ */
/* Solana via public RPC (partial) and Helius (full, keyed)            */
/* ------------------------------------------------------------------ */

interface SolSig {
  signature: string;
  blockTime: number | null;
  err: unknown;
}

export let lastSolCapped = false;

async function fetchSolStats(address: string, prices: Record<string, number>): Promise<ChainStats> {
  const solPrice = prices.SOL || 0;

  // Signatures, paginated back to Jan 1 2026 (cap 1,000).
  const sigs: SolSig[] = [];
  let before: string | undefined;
  for (let page = 0; page < 4 && sigs.length < 1000; page++) {
    const opts: Record<string, unknown> = { limit: 1000 };
    if (before) opts.before = before;
    const pageSigs = (await rpcCall(
      SOL_RPC,
      "getSignaturesForAddress",
      [address, opts],
      15000,
    )) as SolSig[];
    if (!pageSigs.length) break;
    sigs.push(...pageSigs);
    before = pageSigs[pageSigs.length - 1].signature;
    const oldest = pageSigs[pageSigs.length - 1].blockTime;
    if (oldest !== null && oldest < YEAR_START_S) break;
    // small delay between pages — public RPC rate limits
    await new Promise((r) => setTimeout(r, 250));
  }
  const ySigs = sigs.filter((s) => s.blockTime !== null && s.blockTime >= YEAR_START_S);
  if (ySigs.length === 0) return emptyChainStats("solana", address);

  const months = new Map<string, number>();
  const days = new Map<string, number>();
  let firstMs = Infinity;
  for (const s of ySigs) {
    const ms = (s.blockTime as number) * 1000;
    months.set(monthKey(ms), (months.get(monthKey(ms)) ?? 0) + 1);
    days.set(dayKey(ms), (days.get(dayKey(ms)) ?? 0) + 1);
    if (ms < firstMs) firstMs = ms;
  }
  const bestMonth = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestDay = [...days.entries()].sort((a, b) => b[1] - a[1])[0];

  // Transaction bodies are NOT available keyless: the public RPC
  // answers getSignaturesForAddress but returns null / "Method not
  // found" for getParsedTransaction and getTransaction. So fees,
  // volume, token flows and NFTs stay honest zeros here; counts,
  // activity and balance below are real.
  const capped = ySigs.length >= 1000;
  lastSolCapped = capped;

  let peakValueUsd = 0;
  try {
    const bal = (await rpcCall(SOL_RPC, "getBalance", [address], 6000)) as { value?: number };
    peakValueUsd = ((bal.value ?? 0) / 1e9) * solPrice;
  } catch {
    // leave 0
  }

  return {
    chain: "solana",
    address,
    txCount: ySigs.length,
    activeDays: days.size,
    firstTxDate: fmtDay(firstMs),
    feesNative: 0,
    feesUsd: 0,
    volumeUsd: 0,
    mostActiveMonth: bestMonth ? fmtMonth(Date.parse(`${bestMonth[0]}-01T00:00:00Z`)) : "—",
    mostActiveMonthTxns: bestMonth?.[1] ?? 0,
    mostActiveDay: bestDay ? fmtDay(Date.parse(`${bestDay[0]}T00:00:00Z`)) : "—",
    mostActiveDayTxns: bestDay?.[1] ?? 0,
    topTokens: [],
    distinctTokens: 1,
    bestTrade: { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" },
    worstTrade: { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" },
    longestHold: { symbol: "SOL", days: Math.floor((Date.now() - firstMs) / 86400000), bought: fmtDay(firstMs), stillHeld: peakValueUsd > 0 },
    nfts: { count: 0, collections: 0, topCollection: "—", topCollectionCount: 0 },
    protocols: [],
    winRate: 0,
    profitableTrades: 0,
    totalTrades: 0,
    realizedPnlUsd: 0,
    peakValueUsd: Math.round(peakValueUsd),
    peakDate: fmtDay(Date.now()),
  };
}

interface HeliusTx {
  signature: string;
  blockTime: number | null;
  fee: number;
  tokenTransfers?: {
    fromUserAccount?: string;
    toUserAccount?: string;
    mint: string;
    tokenAmount: number;
    tokenStandard?: string;
  }[];
  nativeTransfers?: {
    fromUserAccount?: string;
    toUserAccount?: string;
    amount: number;
  }[];
}

/** Helius parsed history — full Solana detail when HELIUS_API_KEY is set. */
async function fetchSolStatsHelius(
  address: string,
  prices: Record<string, number>,
): Promise<ChainStats> {
  const key = process.env.HELIUS_API_KEY as string;
  const solPrice = prices.SOL || 0;
  const txs: HeliusTx[] = [];
  let before: string | undefined;
  for (let page = 0; page < 10 && txs.length < 1000; page++) {
    const url =
      `${HELIUS_API}/addresses/${address}/transactions?api-key=${encodeURIComponent(key)}&limit=100` +
      (before ? `&before=${before}` : "");
    const pageTxs = (await fetchJson(url, {}, 15000)) as HeliusTx[];
    if (!pageTxs.length) break;
    txs.push(...pageTxs);
    before = pageTxs[pageTxs.length - 1].signature;
    const oldest = pageTxs[pageTxs.length - 1].blockTime;
    if (oldest !== null && oldest < YEAR_START_S) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  const yTxs = txs.filter((t) => t.blockTime !== null && t.blockTime >= YEAR_START_S);
  if (yTxs.length === 0) return emptyChainStats("solana", address);

  const months = new Map<string, number>();
  const days = new Map<string, number>();
  let firstMs = Infinity;
  let feesLamports = 0;
  let nativeVolumeSol = 0;
  const mints = new Map<string, { inUsd: number; outUsd: number; firstInMs: number; lastMs: number; symbol: string }>();
  const nftMints = new Map<string, number>();
  for (const t of yTxs) {
    const ms = (t.blockTime as number) * 1000;
    months.set(monthKey(ms), (months.get(monthKey(ms)) ?? 0) + 1);
    days.set(dayKey(ms), (days.get(dayKey(ms)) ?? 0) + 1);
    if (ms < firstMs) firstMs = ms;
    feesLamports += t.fee ?? 0;
    for (const nt of t.nativeTransfers ?? []) {
      nativeVolumeSol += (nt.amount ?? 0) / 1e9;
    }
    for (const tt of t.tokenTransfers ?? []) {
      if (tt.tokenStandard === "NonFungible") {
        if (tt.toUserAccount === address) {
          nftMints.set(tt.mint, (nftMints.get(tt.mint) ?? 0) + 1);
        }
        continue;
      }
      // Fungible mints are collected here; priced + valued in the pass below.
      if (!mints.has(tt.mint)) {
        mints.set(tt.mint, {
          inUsd: 0, outUsd: 0, firstInMs: Infinity, lastMs: 0,
          symbol: tt.mint.slice(0, 4).toUpperCase(),
        });
      }
    }
  }

  // Price the fungible mints at current prices (one batched call).
  const mintList = [...mints.keys()].slice(0, 20);
  const mintPrices: Record<string, number> = {};
  if (mintList.length > 0) {
    try {
      const j = (await fetchJson(
        `${COINGECKO}/simple/token_price/solana?contract_addresses=${mintList.join(",")}&vs_currencies=usd`,
        {},
        8000,
      )) as Record<string, { usd?: number }>;
      for (const [k, v] of Object.entries(j)) mintPrices[k.toLowerCase()] = v.usd ?? 0;
    } catch {
      // unpriced mints value at $0
    }
  }
  // Second pass: value the flows now that prices are known.
  let tokenVolumeUsd = 0;
  const tradeRows: { symbol: string; pnl: number; pct: number; dateMs: number }[] = [];
  for (const t of yTxs) {
    const ms = (t.blockTime as number) * 1000;
    for (const tt of t.tokenTransfers ?? []) {
      if (tt.tokenStandard === "NonFungible") continue;
      const price = mintPrices[tt.mint.toLowerCase()] ?? 0;
      const usd = (tt.tokenAmount ?? 0) * price;
      const f = mints.get(tt.mint);
      if (!f) continue;
      if (tt.toUserAccount === address) {
        f.inUsd += usd;
        if (ms < f.firstInMs) f.firstInMs = ms;
      }
      if (tt.fromUserAccount === address) f.outUsd += usd;
      if (ms > f.lastMs) f.lastMs = ms;
    }
  }
  for (const [mint, f] of mints) {
    tokenVolumeUsd += f.inUsd + f.outUsd;
    if (f.inUsd > 0 && f.outUsd > 0) {
      const pnl = f.outUsd - f.inUsd;
      tradeRows.push({
        symbol: mint.slice(0, 4).toUpperCase(),
        pnl,
        pct: f.inUsd > 0 ? (pnl / f.inUsd) * 100 : 0,
        dateMs: f.lastMs,
      });
    }
  }
  const bestMonth = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestDay = [...days.entries()].sort((a, b) => b[1] - a[1])[0];
  const feesNative = feesLamports / 1e9;
  const profitable = tradeRows.filter((t) => t.pnl > 0).length;
  const best = [...tradeRows].sort((a, b) => b.pnl - a.pnl)[0];
  const worst = [...tradeRows].sort((a, b) => a.pnl - b.pnl)[0];

  let peakValueUsd = 0;
  try {
    const bal = (await rpcCall(SOL_RPC, "getBalance", [address], 6000)) as { value?: number };
    peakValueUsd = ((bal.value ?? 0) / 1e9) * solPrice;
  } catch {
    // leave 0
  }

  const topTokens: TopToken[] = [...mints.entries()]
    .map(([mint, f]) => ({
      symbol: mint.slice(0, 4).toUpperCase(),
      name: mint.slice(0, 8),
      volumeUsd: Math.round(f.inUsd + f.outUsd),
      color: TOKEN_COLORS[0],
    }))
    .filter((t) => t.volumeUsd > 0)
    .sort((a, b) => b.volumeUsd - a.volumeUsd)
    .slice(0, 3)
    .map((t, i) => ({ ...t, color: TOKEN_COLORS[i] }));
  if (nativeVolumeSol > 0) {
    const solEntry: TopToken = {
      symbol: "SOL", name: "Solana",
      volumeUsd: Math.round(nativeVolumeSol * solPrice), color: TOKEN_COLORS[0],
    };
    const merged = [solEntry, ...topTokens.filter((t) => t.symbol !== "SOL")]
      .sort((a, b) => b.volumeUsd - a.volumeUsd)
      .slice(0, 3)
      .map((t, i) => ({ ...t, color: TOKEN_COLORS[i] }));
    topTokens.splice(0, topTokens.length, ...merged);
  }

  return {
    chain: "solana",
    address,
    txCount: yTxs.length,
    activeDays: days.size,
    firstTxDate: fmtDay(firstMs),
    feesNative: Math.round(feesNative * 1e6) / 1e6,
    feesUsd: Math.round(feesNative * solPrice),
    volumeUsd: Math.round(nativeVolumeSol * solPrice) + Math.round(tokenVolumeUsd),
    mostActiveMonth: bestMonth ? fmtMonth(Date.parse(`${bestMonth[0]}-01T00:00:00Z`)) : "—",
    mostActiveMonthTxns: bestMonth?.[1] ?? 0,
    mostActiveDay: bestDay ? fmtDay(Date.parse(`${bestDay[0]}T00:00:00Z`)) : "—",
    mostActiveDayTxns: bestDay?.[1] ?? 0,
    topTokens,
    distinctTokens: mints.size + (nativeVolumeSol > 0 ? 1 : 0),
    bestTrade: best
      ? { pair: `${best.symbol} / SOL`, token: best.symbol, pnlUsd: Math.round(best.pnl), pnlPct: Math.round(best.pct), date: fmtDay(best.dateMs) }
      : { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" },
    worstTrade: worst
      ? { pair: `${worst.symbol} / SOL`, token: worst.symbol, pnlUsd: Math.round(worst.pnl), pnlPct: Math.round(worst.pct), date: fmtDay(worst.dateMs) }
      : { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" },
    longestHold: { symbol: "SOL", days: Math.floor((Date.now() - firstMs) / 86400000), bought: fmtDay(firstMs), stillHeld: peakValueUsd > 0 },
    nfts: {
      count: [...nftMints.values()].reduce((n, c) => n + c, 0),
      collections: nftMints.size,
      topCollection: nftMints.size > 0 ? [...nftMints.entries()].sort((a, b) => b[1] - a[1])[0][0].slice(0, 8) : "—",
      topCollectionCount: nftMints.size > 0 ? [...nftMints.values()].sort((a, b) => b - a)[0] : 0,
    },
    protocols: [],
    winRate: tradeRows.length === 0 ? 0 : Math.round((profitable / tradeRows.length) * 100),
    profitableTrades: profitable,
    totalTrades: tradeRows.length,
    realizedPnlUsd: Math.round(tradeRows.reduce((n, t) => n + t.pnl, 0)),
    peakValueUsd: Math.round(peakValueUsd),
    peakDate: fmtDay(Date.now()),
  };
}

/* ------------------------------------------------------------------ */
/* activity probe — one cheap tx-count call per EVM chain               */
/* ------------------------------------------------------------------ */

/** All-time tx counts per EVM chain; null = probe failed (unknown). */
export async function probeEvmActivity(
  address: string,
): Promise<Record<EvmChainId, number | null>> {
  const out = {} as Record<EvmChainId, number | null>;
  const wave = 5;
  for (let i = 0; i < EVM_CHAINS.length; i += wave) {
    const batch = EVM_CHAINS.slice(i, i + wave);
    await Promise.all(
      batch.map(async (cfg) => {
        try {
          const count = (await rpcCall(
            cfg.rpc,
            "eth_getTransactionCount",
            [address, "latest"],
            6000,
          )) as string;
          out[cfg.id] = parseInt(count, 16);
        } catch {
          out[cfg.id] = null;
        }
      }),
    );
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* aggregation + cache                                                 */
/* ------------------------------------------------------------------ */

const CACHE_TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { at: number; data: WalletYearResult }>();

export async function getWalletYear(address: string): Promise<WalletYearResult> {
  const key = address.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

  const kind = detectAddressKind(address);
  const notes: Partial<Record<ChainId, string>> = {};
  const sources = {} as Record<ChainId, ChainSource>;
  const chains: ChainStats[] = [];
  const prices = await getNativePrices();
  const truncatedNotes: Partial<Record<ChainId, string>> = {};

  const run = async <T,>(
    chain: ChainId,
    fn: () => Promise<T>,
    unavailableNote: string,
  ): Promise<T | null> => {
    try {
      const s = await withDeadline(fn(), 45000, chain);
      return s;
    } catch (e) {
      notes[chain] = e instanceof Error ? e.message : String(e);
      return null;
    }
  };

  let activeChains: ChainId[] = [];

  if (kind === "solana") {
    // Solana: Helius when keyed, public RPC otherwise.
    const sol = await run(
      "solana",
      () =>
        process.env.HELIUS_API_KEY
          ? fetchSolStatsHelius(address, prices)
          : fetchSolStats(address, prices),
      "history unavailable",
    );
    if (sol) {
      chains.push(sol);
      sources.solana = sol.txCount > 0 ? "real" : "zero";
      if (sol.txCount > 0) activeChains = ["solana"];
      if (lastSolCapped && !process.env.HELIUS_API_KEY) {
        notes.solana =
          "Solana history capped at the 1,000 most recent signatures — counts cover the recent window only, and fees/volume need transaction bodies the public RPC does not serve.";
      }
    } else {
      chains.push(emptyChainStats("solana", address));
      sources.solana = "zero";
    }
    // EVM chains stay zero for a Solana address.
    for (const cfg of EVM_CHAINS) {
      chains.push(emptyChainStats(cfg.id, address));
      sources[cfg.id] = "zero";
    }
  } else if (kind === "evm") {
    // 1. Probe every EVM chain (cheap). Only active chains get a full fetch.
    // A failed probe (null) does NOT blind a chain that has a working
    // history API: mirror/Blockscout chains still get a fetch attempt —
    // the fetch itself reveals activity. RPC-only chains have no other
    // source, so an unreached probe means skip.
    const probe = await probeEvmActivity(address);
    const probeActive = EVM_CHAINS.filter(
      (c) => (probe[c.id] ?? 0) > 0 || (probe[c.id] === null && c.source !== "rpc"),
    );

    // 2. Full fetch for active chains, in parallel.
    const fetched = new Map<EvmChainId, EvmFetchOutcome | null>();
    await Promise.all(
      probeActive.map(async (cfg) => {
        const outcome = await run(
          cfg.id,
          () => fetchEvmChain(cfg, address, prices),
          "history unavailable",
        );
        fetched.set(cfg.id, outcome);
        if (outcome?.truncated) {
          truncatedNotes[cfg.id] =
            "History capped — counts may be partial for very active wallets.";
        }
      }),
    );

    // 3. Assemble. BSC sample data only for genuinely active wallets
    // (>=100 real 2026 txns elsewhere). Anything quieter gets honest
    // zeros — a quiet wallet must not inherit a 1,284-tx mock BSC year.
    let realTxns2026 = 0;
    for (const [id, outcome] of fetched) {
      if (outcome?.stats && id !== "bsc") realTxns2026 += outcome.stats.txCount;
    }
    const hasRealActivity = realTxns2026 >= 100;

    const chainOrder: ChainId[] = [
      "bsc",
      "ethereum",
      "arbitrum",
      "base",
      "optimism",
      "polygon",
      "avalanche",
      "linea",
      "zksync",
      "blast",
      "mantle",
      "scroll",
      "gnosis",
      "fantom",
      "robinhood",
      "solana",
    ];
    for (const cfg of EVM_CHAINS) {
      const outcome = fetched.get(cfg.id);
      if (cfg.id === "bsc") {
        if (outcome?.stats) {
          chains.push(outcome.stats);
          sources.bsc = outcome.detail === "partial" ? "partial" : "real";
          notes.bsc =
            outcome.detail === "partial"
              ? "BSC history is partial without a BscScan key — counts and balance are real, fees/volume/tokens are not available."
              : undefined;
        } else if (hasRealActivity) {
          chains.push(mockChainStats("bsc", address));
          sources.bsc = "sample";
          notes.bsc =
            "No keyless BSC history exists (pruned RPCs, logs disabled, Etherscan BSC is paid-only). Showing labelled sample data.";
        } else {
          chains.push(emptyChainStats("bsc", address));
          sources.bsc = "zero";
          notes.bsc =
            "No keyless BSC history exists (pruned RPCs, logs disabled, Etherscan BSC is paid-only) — showing honest zeros.";
        }
        continue;
      }
      if (outcome?.stats) {
        chains.push(outcome.stats);
        if (outcome.detail === "partial") {
          sources[cfg.id] = "partial";
          notes[cfg.id] =
            "Partial coverage — counts and balance are real, but this chain has no keyless full-history source, so fees, volume, tokens and NFTs read zero.";
        } else {
          sources[cfg.id] = outcome.stats.txCount > 0 ? "real" : "zero";
        }
      } else {
        chains.push(emptyChainStats(cfg.id, address));
        sources[cfg.id] = "zero";
        if (probe[cfg.id] === null) {
          notes[cfg.id] =
            "Could not reach this chain to check activity — treated as zero, not as inactive.";
        }
      }
    }
    // Solana stays zero for an EVM address.
    chains.push(emptyChainStats("solana", address));
    sources.solana = "zero";

    for (const [id, note] of Object.entries(truncatedNotes)) {
      notes[id as ChainId] = note;
    }

    // Active chains, most active first: real 2026 txns first, then the
    // BSC probe count (its sample stats are mock, but the activity is
    // real on-chain). A chain whose probe failed still counts if its
    // history fetch found real transactions.
    const byActivity: { id: ChainId; score: number }[] = [];
    for (const c of chains) {
      const s = c;
      if (c.chain === "bsc" && sources.bsc === "sample") {
        const probeCount = probe.bsc ?? 0;
        if (probeCount > 0) byActivity.push({ id: "bsc", score: probeCount });
        continue;
      }
      if (s.txCount > 0) byActivity.push({ id: c.chain, score: s.txCount });
    }
    byActivity.sort((a, b) => b.score - a.score);
    activeChains = byActivity.map((x) => x.id);

    chains.sort((a, b) => chainOrder.indexOf(a.chain) - chainOrder.indexOf(b.chain));
  } else {
    // Invalid kind — should not reach here (route validates first).
    for (const id of [...EVM_CHAINS.map((c) => c.id), "solana" as ChainId]) {
      chains.push(emptyChainStats(id, address));
      sources[id] = "zero";
    }
  }

  const result: WalletYearResult = {
    year: YEAR,
    address: address.trim(),
    kind,
    chains,
    sources,
    notes,
    activeChains,
  };
  cache.set(key, { at: Date.now(), data: result });
  return result;
}
