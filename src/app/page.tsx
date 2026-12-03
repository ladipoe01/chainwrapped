"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { StoryPlayer } from "@/components/StoryPlayer";
import { loadWalletYear } from "@/lib/adapters";
import { gradeWallet, type WalletGrade } from "@/lib/grading";
import { DEMO_WALLET, shortAddress } from "@/lib/mockData";
import { CHAINS, type AggregatedStats, type ChainFilter } from "@/lib/types";
import { EASE_IN_OUT } from "@/lib/motion";

const FILTERS: { id: ChainFilter; label: string }[] = [
  { id: "all", label: "All chains" },
  { id: "bsc", label: "BSC" },
  { id: "ethereum", label: "Ethereum" },
  { id: "solana", label: "Solana" },
];

export default function Home() {
  const [filter, setFilter] = useState<ChainFilter>("all");
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stats, setStats] = useState<AggregatedStats | null>(null);
  const [grade, setGrade] = useState<WalletGrade | null>(null);

  const play = async () => {
    setLoading(true);
    try {
      const s = await loadWalletYear(DEMO_WALLET, filter);
      setStats(s);
      setGrade(gradeWallet(s));
      setPlaying(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#F4EFE6]">
      {/* lime 2026 sticker */}
      <div className="pointer-events-none absolute right-[8%] top-10 hidden rotate-6 rounded-2xl bg-[#C6F135] px-4 py-3 shadow-[4px_4px_0_#141210] sm:block">
        <span className="font-display text-2xl font-bold tracking-tight text-[#141210]">
          2026
        </span>
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-6 py-14 text-center">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_IN_OUT } }}
          className="font-mono text-[11px] font-bold uppercase tracking-[0.35em] text-black/50"
        >
          Your year on-chain · 2026
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.08, duration: 0.55, ease: EASE_IN_OUT } }}
          className="font-display mt-4 text-[64px] font-bold leading-[0.95] tracking-[-0.03em] text-[#141210] sm:text-[84px]"
        >
          Chain
          <br />
          Wrapped
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.16, duration: 0.55, ease: EASE_IN_OUT } }}
          className="mt-5 max-w-md text-lg leading-snug text-black/65"
        >
          Every swap, every mint, every chain — your wallet&apos;s year as a
          story. Graded, with a persona and a poster to share.
        </motion.p>

        {/* demo wallet */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.24, duration: 0.55, ease: EASE_IN_OUT } }}
          className="mt-8 flex items-center gap-2 rounded-full border border-black/15 bg-black/5 px-4 py-2 text-sm font-semibold text-black/70"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Demo wallet {shortAddress(DEMO_WALLET.address)}
        </motion.div>

        {/* chain switcher */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.32, duration: 0.55, ease: EASE_IN_OUT } }}
          className="mt-8"
        >
          <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-black/50">
            Pick your chains
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              const color =
                f.id === "all"
                  ? "#FFFFFF"
                  : CHAINS[f.id as keyof typeof CHAINS].color;
              return (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                    active
                      ? "text-black"
                      : "border border-black/15 bg-black/5 text-black/70 hover:bg-black/10"
                  }`}
                  style={active ? { background: color } : undefined}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* play button */}
        <motion.button
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.4, duration: 0.55, ease: EASE_IN_OUT } }}
          onClick={play}
          disabled={loading}
          className="font-display mt-10 rounded-full bg-[#141210] px-10 py-4 text-lg font-bold text-[#C6F135] shadow-[0_8px_40px_rgba(20,18,16,0.3)] transition hover:brightness-110 active:scale-95 disabled:opacity-60"
        >
          {loading ? "Loading your year…" : "▶  Play my Wrapped"}
        </motion.button>

        {/* feature strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 0.5, duration: 0.55, ease: EASE_IN_OUT } }}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-black/50"
        >
          <span>16 slides</span>
          <span className="h-1 w-1 rounded-full bg-black/25" />
          <span>Wallet Score 0–100</span>
          <span className="h-1 w-1 rounded-full bg-black/25" />
          <span>Shareable poster</span>
          <span className="h-1 w-1 rounded-full bg-black/25" />
          <span>No wallet connection</span>
        </motion.div>

        <p className="mt-8 text-[11px] leading-relaxed text-black/40">
          Demo data for now — no real wallet, no signing, nothing leaves your
          browser. Real chain data (BscScan, Etherscan, Helius + CoinGecko
          prices) plugs into the adapter layer next.
        </p>
      </div>

      {playing && stats && grade && (
        <StoryPlayer
          stats={stats}
          grade={grade}
          onExit={() => setPlaying(false)}
        />
      )}
    </main>
  );
}
