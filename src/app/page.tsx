"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { StoryPlayer } from "@/components/StoryPlayer";
import { loadWalletYear } from "@/lib/adapters";
import { gradeWallet, type WalletGrade } from "@/lib/grading";
import { DEMO_WALLET, shortAddress } from "@/lib/mockData";
import { CHAINS, type AggregatedStats, type ChainFilter } from "@/lib/types";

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
    <main className="relative min-h-dvh overflow-hidden bg-[#0A0A0F]">
      {/* backdrop glow */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-violet-600/30 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-pink-600/20 blur-[120px]" />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-6 py-14 text-center">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[11px] font-bold uppercase tracking-[0.35em] text-white/50"
        >
          Your year on-chain · 2026
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.08 } }}
          className="font-display mt-4 bg-gradient-to-r from-violet-400 via-pink-400 to-amber-300 bg-clip-text text-[64px] font-black leading-[0.95] tracking-tight text-transparent sm:text-[84px]"
        >
          Chain
          <br />
          Wrapped
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.16 } }}
          className="mt-5 max-w-md text-lg leading-snug text-white/70"
        >
          Every swap, every mint, every chain — your wallet&apos;s year as a
          story. Graded, with a persona and a poster to share.
        </motion.p>

        {/* demo wallet */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.24 } }}
          className="mt-8 flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Demo wallet {shortAddress(DEMO_WALLET.address)}
        </motion.div>

        {/* chain switcher */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.32 } }}
          className="mt-8"
        >
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.25em] text-white/50">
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
                    active ? "text-black" : "bg-white/10 text-white hover:bg-white/15"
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
          animate={{ opacity: 1, y: 0, transition: { delay: 0.4 } }}
          onClick={play}
          disabled={loading}
          className="font-display mt-10 rounded-full bg-gradient-to-r from-violet-500 via-pink-500 to-amber-400 px-10 py-4 text-lg font-black text-white shadow-[0_8px_40px_rgba(219,39,119,0.45)] transition hover:brightness-110 active:scale-95 disabled:opacity-60"
        >
          {loading ? "Loading your year…" : "▶  Play my Wrapped"}
        </motion.button>

        {/* feature strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 0.5 } }}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-white/50"
        >
          <span>16 slides</span>
          <span className="h-1 w-1 rounded-full bg-white/30" />
          <span>Wallet Score 0–100</span>
          <span className="h-1 w-1 rounded-full bg-white/30" />
          <span>Shareable poster</span>
          <span className="h-1 w-1 rounded-full bg-white/30" />
          <span>No wallet connection</span>
        </motion.div>

        <p className="mt-8 text-[11px] leading-relaxed text-white/35">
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
