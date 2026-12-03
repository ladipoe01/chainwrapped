import type { AggregatedStats } from "./types";

export interface SubScores {
  activity: number;
  profitability: number;
  diversification: number;
  diamondHands: number;
  explorer: number;
}

export type LetterGrade = "S" | "A" | "B" | "C" | "D";

export interface Persona {
  name: string;
  tagline: string;
  summary: string;
}

export interface WalletGrade {
  score: number;
  letter: LetterGrade;
  subs: SubScores;
  persona: Persona;
}

const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));

/**
 * The Wallet Score is COMPUTED from the stats — nothing is hardcoded.
 * Each sub-score is 0–100; the overall score is a weighted average.
 */
export function gradeWallet(s: AggregatedStats): WalletGrade {
  // Activity — how much you actually used your wallet.
  // Log-scaled tx count (1,000 tx ≈ 100) blended with active days.
  const txScore = clamp((100 * Math.log10(s.txCount + 1)) / 3);
  const daysScore = clamp((s.activeDays / 365) * 100);
  const activity = Math.round(txScore * 0.6 + daysScore * 0.4);

  // Profitability — win rate plus realised P&L.
  // P&L component centres on $0 = 50, ±$5k swings it to the edges.
  const pnlScore = clamp(50 + s.realizedPnlUsd / 100);
  const profitability = Math.round(s.winRate * 0.6 + pnlScore * 0.4);

  // Diversification — distinct tokens, chains and protocols touched.
  const diversification = Math.round(
    clamp(
      s.distinctTokens * 2.2 +
        s.chainsUsed.length * 12 +
        s.protocols.length * 2,
    ),
  );

  // Diamond Hands — longest hold, with a bonus for still holding it.
  const diamondHands = Math.round(
    clamp(s.longestHold.days / 3.65 + (s.longestHold.stillHeld ? 8 : 0)),
  );

  // Explorer — protocols, chains, NFT collections.
  const explorer = Math.round(
    clamp(
      s.protocols.length * 6 +
        s.chainsUsed.length * 12 +
        s.nfts.collections * 3,
    ),
  );

  const subs: SubScores = {
    activity,
    profitability,
    diversification,
    diamondHands,
    explorer,
  };

  const score = Math.round(
    activity * 0.25 +
      profitability * 0.3 +
      diversification * 0.15 +
      diamondHands * 0.15 +
      explorer * 0.15,
  );

  const letter: LetterGrade =
    score >= 90 ? "S" : score >= 80 ? "A" : score >= 70 ? "B" : score >= 60 ? "C" : "D";

  return { score, letter, subs, persona: pickPersona(s, subs) };
}

function pickPersona(s: AggregatedStats, subs: SubScores): Persona {
  if (subs.diamondHands >= 80 && subs.activity < 65) {
    return {
      name: "The Quiet Accumulator",
      tagline: "Buys. Holds. Says nothing.",
      summary: `You barely flinched all year — your longest hold ran ${s.longestHold.days} days and counting. While everyone else panic-sold, you just kept stacking.`,
    };
  }
  if (subs.profitability >= 75 && subs.activity >= 70) {
    return {
      name: "The Sharp Trader",
      tagline: "In, out, profit. Repeat.",
      summary: `A ${s.winRate}% win rate across ${s.totalTrades} trades and $${s.realizedPnlUsd.toLocaleString()} in realised profit. You trade like it's a job — because for you, it might as well be.`,
    };
  }
  if (subs.explorer >= 80) {
    return {
      name: "The Chain Explorer",
      tagline: "Every chain. Every protocol. No fear.",
      summary: `You touched ${s.protocols.length} protocols across ${s.chainsUsed.length} chains and collected from ${s.nfts.collections} NFT collections. If it exists on-chain, you've probably clicked it.`,
    };
  }
  if (subs.activity >= 85) {
    return {
      name: "The Degenerate Dynamo",
      tagline: "Sleep is a rumour. Gas is a lifestyle.",
      summary: `${s.txCount.toLocaleString()} transactions in a year — that's roughly ${Math.round(s.txCount / 52)} a week, every week. Your wallet never rests, and honestly, neither do you.`,
    };
  }
  if (s.winRate < 45) {
    return {
      name: "The Hopium Holder",
      tagline: "Down bad, but never out.",
      summary: `A ${s.winRate}% win rate and a worst trade of ${s.worstTrade.pnlPct}% — but you're still here, still holding, still believing. Next year is your year. Probably.`,
    };
  }
  return {
    name: "The Steady Stacker",
    tagline: "Slow and steady wins the cycle.",
    summary: `Solid activity, solid holds, no drama. You moved $${s.volumeUsd.toLocaleString()} this year and kept your head while the market lost its mind.`,
  };
}
