import type { WalletYear } from "./types";

/**
 * DEMO DATA — one fictional wallet's 2026, used while the real chain
 * adapters are being built. Nothing here is a real user.
 *
 * BSC, Ethereum AND Solana are all first-class from day one — full
 * realistic detail for all three chains. BSC leads the ordering
 * (it's the home chain), Solana sits right alongside the EVM chains.
 */
export const DEMO_WALLET: WalletYear = {
  year: 2026,
  address: "0x7a3f9c2e41B8d6A05fE77c1D903a4b6C8e9F2a1",
  chains: [
    {
      chain: "bsc",
      address: "0x7a3f9c2e41B8d6A05fE77c1D903a4b6C8e9F2a1",
      txCount: 1284,
      activeDays: 214,
      firstTxDate: "Jan 9",
      feesNative: 0.42,
      feesUsd: 251,
      volumeUsd: 86400,
      mostActiveMonth: "October",
      mostActiveMonthTxns: 231,
      mostActiveDay: "Oct 14",
      mostActiveDayTxns: 47,
      topTokens: [
        { symbol: "CAKE", name: "PancakeSwap", volumeUsd: 21300, color: "#D1884F" },
        { symbol: "BNB", name: "BNB", volumeUsd: 18900, color: "#F0B90B" },
        { symbol: "USDT", name: "Tether", volumeUsd: 12400, color: "#26A17B" },
      ],
      distinctTokens: 23,
      bestTrade: { pair: "PEPE / BNB", token: "PEPE", pnlUsd: 3840, pnlPct: 212, date: "Mar 22" },
      worstTrade: { pair: "LUNA2 / BNB", token: "LUNA2", pnlUsd: -1120, pnlPct: -68, date: "Jul 7" },
      longestHold: { symbol: "CAKE", days: 342, bought: "Jan 18", stillHeld: true },
      nfts: { count: 27, collections: 6, topCollection: "Pancake Squad", topCollectionCount: 6 },
      protocols: ["PancakeSwap", "Venus", "Beefy", "ApeSwap", "Thena"],
      winRate: 58,
      profitableTrades: 212,
      totalTrades: 365,
      realizedPnlUsd: 4180,
      peakValueUsd: 48200,
      peakDate: "Nov 3",
    },
    {
      chain: "ethereum",
      address: "0x7a3f9c2e41B8d6A05fE77c1D903a4b6C8e9F2a1",
      txCount: 486,
      activeDays: 167,
      firstTxDate: "Feb 2",
      feesNative: 0.86,
      feesUsd: 2940,
      volumeUsd: 142700,
      mostActiveMonth: "March",
      mostActiveMonthTxns: 94,
      mostActiveDay: "Mar 8",
      mostActiveDayTxns: 31,
      topTokens: [
        { symbol: "ETH", name: "Ethereum", volumeUsd: 61200, color: "#627EEA" },
        { symbol: "USDC", name: "USD Coin", volumeUsd: 28400, color: "#2775CA" },
        { symbol: "UNI", name: "Uniswap", volumeUsd: 14800, color: "#FF007A" },
      ],
      distinctTokens: 18,
      bestTrade: { pair: "UNI / ETH", token: "UNI", pnlUsd: 5620, pnlPct: 96, date: "Apr 11" },
      worstTrade: { pair: "APE / ETH", token: "APE", pnlUsd: -2340, pnlPct: -54, date: "Aug 19" },
      longestHold: { symbol: "ETH", days: 398, bought: "Jan 30", stillHeld: true },
      nfts: { count: 12, collections: 4, topCollection: "Pudgy Penguins", topCollectionCount: 2 },
      protocols: ["Uniswap", "Aave", "Lido", "OpenSea", "Blur"],
      winRate: 61,
      profitableTrades: 148,
      totalTrades: 243,
      realizedPnlUsd: 8940,
      peakValueUsd: 96800,
      peakDate: "Dec 1",
    },
    {
      chain: "solana",
      address: "7xKq9mP2vR8tNw4sL6dHc3bA5fE1gJ9hK2mN4pQ7r",
      txCount: 742,
      activeDays: 189,
      firstTxDate: "Jan 21",
      feesNative: 4.6,
      feesUsd: 812,
      volumeUsd: 98500,
      mostActiveMonth: "September",
      mostActiveMonthTxns: 148,
      mostActiveDay: "Sep 12",
      mostActiveDayTxns: 38,
      topTokens: [
        { symbol: "SOL", name: "Solana", volumeUsd: 34200, color: "#14F195" },
        { symbol: "JUP", name: "Jupiter", volumeUsd: 18600, color: "#C7F284" },
        { symbol: "RAY", name: "Raydium", volumeUsd: 9800, color: "#F2A33C" },
      ],
      distinctTokens: 21,
      bestTrade: { pair: "JUP / SOL", token: "JUP", pnlUsd: 2940, pnlPct: 134, date: "May 30" },
      worstTrade: { pair: "WIF / SOL", token: "WIF", pnlUsd: -1480, pnlPct: -58, date: "Aug 2" },
      longestHold: { symbol: "SOL", days: 311, bought: "Feb 4", stillHeld: true },
      nfts: { count: 18, collections: 5, topCollection: "Mad Lads", topCollectionCount: 3 },
      protocols: ["Jupiter", "Raydium", "Marinade", "Magic Eden", "Kamino"],
      winRate: 57,
      profitableTrades: 132,
      totalTrades: 231,
      realizedPnlUsd: 6730,
      peakValueUsd: 61400,
      peakDate: "Oct 27",
    },
  ],
};

export function shortAddress(address: string): string {
  if (address.length <= 13) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
