/**
 * Real wallet data — keyless only. No API keys, no sign-ups.
 *
 * Sources (all public, no key):
 * - Ethereum: Routescan API v2 (tx list, ERC-20 + ERC-721 transfers).
 *   Etherscan V2 needs a key now and BSC is paid-only there, so
 *   Routescan is the keyless history source for ETH.
 * - Solana: public mainnet RPC — getSignaturesForAddress (capped at
 *   1,000 sigs) + getParsedTransaction for a sample.
 * - BSC: NO keyless full-history source exists. Verified Dec 2026:
 *   public RPCs are pruned (eth_getTransactionCount at a past block
 *   fails "missing trie node"), eth_getLogs is disabled on the
 *   dataseeds ("limit exceeded" even for a 10-block range), Etherscan
 *   V2 answers BSC with "Free API access is not supported for this
 *   chain", Routescan's explorer API does not index BSC, and
 *   Blockchair/Tokenview have no BSC coverage. So BSC returns
 *   `null` (unavailable) and the aggregator falls back to labelled
 *   sample data for wallets that are active elsewhere, or honest
 *   zeros for inactive addresses. Never silently mock as real.
 * - Prices: CoinGecko demo API, no key (simple price endpoints).
 *
 * Everything is approximate where the keyless data forces it to be:
 * trade P&L is net token flow valued at CURRENT prices (no free
 * historical per-trade prices exist keyless), BSC fees are estimated,
 * portfolio peak is the latest known balance value. The code says so
 * wherever it does it — nothing here pretends to be exact.
 */
import type { ChainId, ChainStats, TopToken, Trade } from "./types";
import { CHAINS } from "./types";
import { DEMO_WALLET } from "./mockData";

export const YEAR = 2026;
export const YEAR_START_S = Math.floor(Date.UTC(YEAR, 0, 1) / 1000);
export const YEAR_START_MS = YEAR_START_S * 1000;

const ROUTESCAN = "https://api.routescan.io/v2/network/mainnet/evm/1";
const ETH_RPC = "https://ethereum-rpc.publicnode.com";
const SOL_RPC = "https://api.mainnet-beta.solana.com";
const COINGECKO = "https://api.coingecko.com/api/v3";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

export type AddressKind = "evm" | "solana" | null;
export type ChainSource = "real" | "sample" | "zero";

export interface WalletYearResult {
  year: number;
  address: string;
  kind: AddressKind;
  chains: ChainStats[];
  sources: Record<ChainId, ChainSource>;
  /** human-readable reason when a chain could not be read for real */
  notes: Partial<Record<ChainId, string>>;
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

let priceCache: { at: number; data: Record<string, number> } | null = null;

export async function getNativePrices(): Promise<Record<string, number>> {
  const now = Date.now();
  if (priceCache && now - priceCache.at < 5 * 60 * 1000) return priceCache.data;
  const out: Record<string, number> = { BNB: 0, ETH: 0, SOL: 0 };
  try {
    const j = (await fetchJson(
      `${COINGECKO}/simple/price?ids=binancecoin,ethereum,solana&vs_currencies=usd`,
      {},
      8000,
    )) as Record<string, { usd?: number }>;
    out.BNB = j.binancecoin?.usd ?? 0;
    out.ETH = j.ethereum?.usd ?? 0;
    out.SOL = j.solana?.usd ?? 0;
  } catch {
    // prices stay 0 — USD figures degrade to 0 rather than failing the route
  }
  priceCache = { at: now, data: out };
  return out;
}

/** Current USD price per ERC-20 contract on Ethereum (batched, one call). */
async function getEthTokenPrices(
  contracts: string[],
): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const list = [...new Set(contracts.map((c) => c.toLowerCase()))].slice(0, 20);
  if (list.length === 0) return out;
  try {
    const j = (await fetchJson(
      `${COINGECKO}/simple/token_price/ethereum?contract_addresses=${list.join(",")}&vs_currencies=usd`,
      {},
      8000,
    )) as Record<string, { usd?: number }>;
    for (const [k, v] of Object.entries(j)) out[k.toLowerCase()] = v.usd ?? 0;
  } catch {
    // unknown prices stay absent (= treated as 0 volume)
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
/* Ethereum via Routescan                                              */
/* ------------------------------------------------------------------ */

interface RsTx {
  hash: string;
  from: string;
  to: string | null;
  value: string;
  /** unix seconds (mirror) or ISO string (v2) */
  timeStamp: string;
  timestamp?: string;
  gasUsed?: string;
  gasPrice?: string;
  blockNumber: string;
}

/** Routescan v2 timestamps are ISO strings (not Etherscan-style unix). */
function tsMs(item: { timestamp?: string; timeStamp?: string }): number {
  if (item.timestamp) return Date.parse(item.timestamp);
  if (item.timeStamp) return Number(item.timeStamp) * 1000;
  return NaN;
}

/**
 * Parallel paging over Routescan's Etherscan-format mirror
 * (/etherscan/api?module=account&action=txlist|tokentx|tokennfttx).
 * Unlike the v2 cursor API this supports page/offset + startblock, so
 * pages are independent and can be fetched concurrently in waves.
 * startblock sits just before 2026-01-01 (block ~24.1M); every item is
 * still filtered by its unix timestamp, so nothing pre-2026 leaks in.
 */
const MIRROR = `${ROUTESCAN}/etherscan/api`;
const START_BLOCK_2026 = 24100000;

async function mirrorPages<T>(
  action: string,
  address: string,
  limit: number,
  maxPages: number,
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
          `${MIRROR}?module=account&action=${action}&address=${address}` +
          `&startblock=${START_BLOCK_2026}&endblock=99999999&page=${page}&offset=${limit}&sort=asc`;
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
        const key =
          (it as { hash?: string }).hash ?? JSON.stringify(it);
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

export let lastEthTruncated = false;

async function fetchEthStats(address: string, prices: Record<string, number>): Promise<ChainStats> {
  const lower = address.toLowerCase();
  const ethPrice = prices.ETH || 0;

  // --- native tx history (2026 only) ---
  const { items: txs, truncated: txTruncated } = await mirrorPages<RsTx>(
    "txlist",
    address,
    100,
    30,
  );
  const yTxs = txs.filter((t) => tsMs(t) >= YEAR_START_MS);
  lastEthTruncated = txTruncated;
  const sent = yTxs.filter((t) => t.from.toLowerCase() === lower);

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
  for (const t of yTxs) {
    try {
      nativeVolume += Number(BigInt(t.value)) / 1e18;
    } catch {
      // skip
    }
  }

  const months = new Map<string, number>();
  const days = new Map<string, number>();
  let firstTs = Infinity;
  const protocols = new Set<string>();
  for (const t of yTxs) {
    const ms = tsMs(t);
    months.set(monthKey(ms), (months.get(monthKey(ms)) ?? 0) + 1);
    days.set(dayKey(ms), (days.get(dayKey(ms)) ?? 0) + 1);
    if (ms < firstTs) firstTs = ms;
    const to = (t.to ?? "").toLowerCase();
    if (KNOWN_PROTOCOLS[to]) protocols.add(KNOWN_PROTOCOLS[to]);
  }
  const bestMonth = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestDay = [...days.entries()].sort((a, b) => b[1] - a[1])[0];

  // --- ERC-20 transfers: token flows, trades, top tokens ---
  interface RsErc20 {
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
  const { items: erc20 } = await mirrorPages<RsErc20>("tokentx", address, 100, 10);
  const yErc20 = erc20.filter((t) => tsMs(t) >= YEAR_START_MS);
  const contracts = [...new Set(yErc20.map((t) => t.contractAddress))];
  const tokenPrices = await getEthTokenPrices(contracts);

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
  for (const t of yErc20) {
    const key = t.contractAddress.toLowerCase();
    const dec = Number(t.tokenDecimal ?? 18);
    const amount = Number(t.value) / 10 ** dec;
    const price = tokenPrices[key] ?? 0;
    const usd = amount * price;
    const ms = tsMs(t);
    const f = flows.get(key) ?? {
      symbol: (t.tokenSymbol ?? shortAddr(t.contractAddress)).toUpperCase(),
      name: t.tokenName ?? t.tokenSymbol ?? shortAddr(t.contractAddress),
      contract: t.contractAddress,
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
    const ethVol = Math.round(nativeVolume * ethPrice);
    const ethEntry: TopToken = { symbol: "ETH", name: "Ethereum", volumeUsd: ethVol, color: TOKEN_COLORS[0] };
    const merged = [ethEntry, ...topTokens.filter((t) => t.symbol !== "ETH")]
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
    ? { pair: `${best.symbol} / ETH`, token: best.symbol, pnlUsd: Math.round(best.pnl), pnlPct: Math.round(best.pct), date: fmtDay(best.dateMs) }
    : { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" };
  const worstTrade: Trade = worst
    ? { pair: `${worst.symbol} / ETH`, token: worst.symbol, pnlUsd: Math.round(worst.pnl), pnlPct: Math.round(worst.pct), date: fmtDay(worst.dateMs) }
    : { pair: "—", token: "—", pnlUsd: 0, pnlPct: 0, date: "—" };

  // Longest hold: earliest first-in token, still-held check via balanceOf.
  let longestHold: ChainStats["longestHold"] = {
    symbol: "ETH",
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
        ETH_RPC,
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

  // --- ERC-721 transfers: NFTs received ---
  interface RsErc721 {
    hash: string;
    from: string;
    to: string;
    timeStamp: string;
    timestamp?: string;
    contractAddress: string;
    tokenName?: string;
  }
  const { items: erc721 } = await mirrorPages<RsErc721>("tokennfttx", address, 100, 4);
  const yNft = erc721.filter(
    (t) => tsMs(t) >= YEAR_START_MS && t.to.toLowerCase() === lower,
  );
  const nftByCollection = new Map<string, { count: number; name: string }>();
  for (const t of yNft) {
    const cur = nftByCollection.get(t.contractAddress) ?? { count: 0, name: t.tokenName ?? shortAddr(t.contractAddress) };
    cur.count++;
    if (t.tokenName) cur.name = t.tokenName;
    nftByCollection.set(t.contractAddress, cur);
  }
  const topNft = [...nftByCollection.entries()].sort((a, b) => b[1].count - a[1].count)[0];

  // --- current balance = latest known portfolio value (labelled peak) ---
  let peakValueUsd = 0;
  try {
    const bal = (await rpcCall(ETH_RPC, "eth_getBalance", [address, "latest"], 6000)) as string;
    peakValueUsd = (Number(BigInt(bal)) / 1e18) * ethPrice;
  } catch {
    // leave 0
  }

  const volumeUsd =
    Math.round(nativeVolume * ethPrice) +
    Math.round([...flows.values()].reduce((n, f) => n + f.inUsd + f.outUsd, 0));

  return {
    chain: "ethereum",
    address,
    txCount: yTxs.length,
    activeDays: days.size,
    firstTxDate: firstTs === Infinity ? "—" : fmtDay(firstTs),
    feesNative: Math.round(feesNative * 1e6) / 1e6,
    feesUsd: Math.round(feesNative * ethPrice),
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
/* Solana via public RPC                                               */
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
  // found" for getParsedTransaction and getTransaction (verified on
  // api.mainnet-beta.solana.com, publicnode and ankr — all 403 or
  // disabled). So fees, volume, token flows and NFTs stay honest
  // zeros here; counts, activity and balance below are real.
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

/* ------------------------------------------------------------------ */
/* BSC — no keyless history (see header). Returns null = unavailable. */
/* ------------------------------------------------------------------ */

async function fetchBscStats(_address: string): Promise<ChainStats | null> {
  // Deliberately no RPC attempt for history: public BSC nodes are pruned
  // and eth_getLogs is disabled, so any "2026" number would be invented.
  // The aggregator falls back to labelled sample data or honest zeros.
  return null;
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

  const run = async (
    chain: ChainId,
    fn: () => Promise<ChainStats | null>,
    unavailableNote: string,
  ): Promise<ChainStats | null> => {
    try {
      const s = await withDeadline(fn(), 28000, chain);
      if (!s) {
        notes[chain] = unavailableNote;
        return null;
      }
      return s;
    } catch (e) {
      notes[chain] = e instanceof Error ? e.message : String(e);
      return null;
    }
  };

  // Chains run in parallel; one slow chain never blocks the others.
  const [eth, sol, bsc] = await Promise.all([
    kind === "evm"
      ? run("ethereum", () => fetchEthStats(address, prices), "history unavailable")
      : Promise.resolve(null),
    kind === "solana"
      ? run("solana", () => fetchSolStats(address, prices), "history unavailable")
      : Promise.resolve(null),
    kind === "evm"
      ? run(
          "bsc",
          () => fetchBscStats(address),
          "No keyless BSC history exists (pruned RPCs, logs disabled, Etherscan BSC is paid-only). Showing labelled sample data.",
        )
      : Promise.resolve(null),
  ]);

  // BSC sample data only for genuinely active wallets (>=100 real
  // txns elsewhere). Anything quieter gets honest zeros — a 47-tx
  // wallet must not inherit a 1,284-tx mock BSC year.
  const realTxns =
    (eth !== null ? eth.txCount : 0) + (sol !== null ? sol.txCount : 0);
  const hasRealActivity = realTxns >= 100;

  if (kind === "evm" && lastEthTruncated) {
    notes.ethereum =
      "Ethereum history capped at 3,000 transactions — counts may be partial for very active wallets.";
  }
  if (kind === "solana" && lastSolCapped) {
    notes.solana =
      "Solana history capped at the 1,000 most recent signatures — counts cover the recent window only, and fees/volume need transaction bodies the public RPC does not serve.";
  }

  // Ethereum
  if (eth) {
    chains.push(eth);
    sources.ethereum = eth.txCount > 0 ? "real" : "zero";
  } else {
    chains.push(emptyChainStats("ethereum", address));
    sources.ethereum = "zero";
  }
  // Solana
  if (sol) {
    chains.push(sol);
    sources.solana = sol.txCount > 0 ? "real" : "zero";
  } else {
    chains.push(emptyChainStats("solana", address));
    sources.solana = "zero";
  }
  // BSC: labelled sample for genuinely active wallets, honest zero otherwise.
  if (bsc) {
    chains.push(bsc);
    sources.bsc = "real";
  } else if (hasRealActivity) {
    chains.push(mockChainStats("bsc", address));
    sources.bsc = "sample";
  } else {
    chains.push(emptyChainStats("bsc", address));
    sources.bsc = "zero";
    // The fetch note promises sample data — correct it when no sample
    // is actually shown.
    notes.bsc =
      "No keyless BSC history exists (pruned RPCs, logs disabled, Etherscan BSC is paid-only) — showing honest zeros.";
  }

  // Keep BSC first in ordering (home chain), then Ethereum, Solana.
  const order: ChainId[] = ["bsc", "ethereum", "solana"];
  chains.sort((a, b) => order.indexOf(a.chain) - order.indexOf(b.chain));

  const result: WalletYearResult = {
    year: YEAR,
    address: address.trim(),
    kind,
    chains,
    sources,
    notes,
  };
  cache.set(key, { at: Date.now(), data: result });
  return result;
}
