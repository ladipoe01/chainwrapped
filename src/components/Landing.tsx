"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { StoryPlayer } from "@/components/StoryPlayer";
import { HeadToHead } from "@/components/HeadToHead";
import { aggregate, hasMockData, loadWalletYear, zeroChainStats } from "@/lib/adapters";
import { gradeWallet, type WalletGrade } from "@/lib/grading";
import { DEMO_WALLET } from "@/lib/mockData";
import {
  ALL_CHAIN_IDS,
  CHAINS,
  type AggregatedStats,
  type ChainFilter,
  type ChainId,
  type ChainStats,
} from "@/lib/types";
import { EASE_IN_OUT } from "@/lib/motion";
import { ThemeToggle } from "@/lib/theme-mode";

/** Default picker: every supported chain, not just the demo wallet's
    three — Robinhood included. A real wallet's load narrows this to
    its active chains; the demo resets it to the full list. */
const DEMO_FILTERS: { id: ChainFilter; label: string }[] = [
  { id: "all", label: "All chains" },
  ...ALL_CHAIN_IDS.map((c) => ({ id: c as ChainFilter, label: CHAINS[c].short })),
];


function isValidAddress(a: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(a) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
}

interface StatsResponse {
  year: number;
  address: string;
  chains: ChainStats[];
  sources: Record<ChainId, "real" | "sample" | "zero" | "partial">;
  notes?: Partial<Record<ChainId, string>>;
  activeChains?: ChainId[];
}

export default function Landing({
  initialAddress = "",
  initialChain = "all",
}: {
  initialAddress?: string;
  initialChain?: string;
}) {
  const [filter, setFilter] = useState<ChainFilter>(
    DEMO_FILTERS.some((f) => f.id === initialChain) ? (initialChain as ChainFilter) : "all",
  );
  /** chain chips: demo set until a real wallet loads, then All + only
      the chains that wallet is actually active on, most active first */
  const [filters, setFilters] = useState<{ id: ChainFilter; label: string }[]>(DEMO_FILTERS);
  const [activeChains, setActiveChains] = useState<ChainId[]>([]);
  const chipRowRef = useRef<HTMLDivElement>(null);

  // Keep the selected chip visible: the row scrolls on mobile, and a
  // filter change must never leave the active chip hidden off-screen.
  useEffect(() => {
    chipRowRef.current
      ?.querySelector<HTMLElement>("[data-selected]")
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [filter, filters]);
  const [address, setAddress] = useState(initialAddress);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [stats, setStats] = useState<AggregatedStats | null>(null);
  const [grade, setGrade] = useState<WalletGrade | null>(null);
  /** chains whose stats are labelled sample data (mock fallback) */
  const [sampleChains, setSampleChains] = useState<ChainId[]>([]);
  /** chain the demo wallet has no mock data for — shown as honest zeros */
  const [demoZeroChain, setDemoZeroChain] = useState<ChainId | null>(null);
  /** the real address the current story is about ("" = demo) */
  const [realAddress, setRealAddress] = useState("");
  const autoLoaded = useRef(false);

  const playReal = useCallback(
    async (addr: string, f: ChainFilter) => {
      setLoading(true);
      setError(null);
      setDemoZeroChain(null);
      try {
        const res = await fetch(`/api/stats?address=${encodeURIComponent(addr)}`);
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? `Stats request failed (${res.status})`);
        }
        const data = (await res.json()) as StatsResponse;
        // Auto-detect: the API lists the chains this wallet is actually
        // active on, most active first. Chips shrink to those chains;
        // a requested chain with no activity falls back to the most active.
        const active = (data.activeChains ?? []).filter((c) =>
          ALL_CHAIN_IDS.includes(c),
        );
        setActiveChains(active);
        setFilters([
          { id: "all", label: "All chains" },
          ...active.map((c) => ({ id: c as ChainFilter, label: CHAINS[c].short })),
        ]);
        const resolved: ChainFilter =
          f === "all" ? "all" : active.includes(f as ChainId) ? f : (active[0] ?? "all");
        setFilter(resolved);
        const wanted = resolved === "all" ? ALL_CHAIN_IDS : [resolved];
        const s = aggregate(
          { year: 2026, address: data.address, chains: [] },
          data.chains.filter((c) => wanted.includes(c.chain)),
        );
        setStats(s);
        setGrade(gradeWallet(s));
        setSampleChains(ALL_CHAIN_IDS.filter((c) => data.sources[c] === "sample"));
        setRealAddress(data.address);
        setPlaying(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load that wallet.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const playDemo = useCallback(async (f: ChainFilter) => {
    setLoading(true);
    setError(null);
    try {
      setFilters(DEMO_FILTERS);
      setActiveChains([]);
      setDemoZeroChain(null);
      let s: AggregatedStats;
      if (f === "all" || hasMockData(f as ChainId)) {
        s = await loadWalletYear(DEMO_WALLET, f);
      } else {
        // Demo wallet only has mock data for BSC / Ethereum / Solana.
        // Any other chain shows honest zeros — never the demo numbers
        // under another chain's name.
        s = aggregate(DEMO_WALLET, [zeroChainStats(f as ChainId, DEMO_WALLET.address)]);
        setDemoZeroChain(f as ChainId);
      }
      setStats(s);
      setGrade(gradeWallet(s));
      setSampleChains([]);
      setRealAddress("");
      setPlaying(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const play = useCallback(() => {
    const addr = address.trim();
    if (!addr) return playDemo(filter);
    if (!isValidAddress(addr)) {
      setError("That doesn't look like an EVM (0x…) or Solana address.");
      return;
    }
    return playReal(addr, filter);
  }, [address, filter, playDemo, playReal]);

  // A shared link (?address=…) loads that wallet straight into the story.
  useEffect(() => {
    if (autoLoaded.current) return;
    if (initialAddress && isValidAddress(initialAddress)) {
      autoLoaded.current = true;
      void playReal(initialAddress, filter);
    }
  }, [initialAddress, filter, playReal]);

  const sampleNote =
    sampleChains.length > 0
      ? `${sampleChains.map((c) => CHAINS[c].short).join(", ")} ${sampleChains.length === 1 ? "is" : "are"} sample data — no keyless history exists for ${sampleChains.length === 1 ? "this chain" : "these chains"}, so ${sampleChains.length === 1 ? "it shows" : "they show"} the demo numbers, clearly labelled.`
      : null;

  const demoZeroNote = demoZeroChain
    ? `Demo wallet has no activity on ${CHAINS[demoZeroChain].name} — paste your own wallet to see real numbers.`
    : null;

  const activeNote =
    activeChains.length > 0
      ? `Active on ${activeChains.map((c) => CHAINS[c].name).join(" · ")}`
      : null;

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#F4EFE6] dark:bg-[#0A0B0D]">
      {/* header: logo + wordmark left, 2026 pill right */}
      <header className="relative z-10 mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Image src="/logo.svg" alt="ChainWrapped logo" width={36} height={36} priority />
          <span className="font-display text-lg font-black tracking-tight text-[#141210] dark:text-white">
            CHAINWRAPPED
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="rotate-3 rounded-xl bg-[#FFB020] px-3 py-1.5 shadow-[3px_3px_0_#141210]">
            <span className="font-display text-base font-black tracking-tight text-[#141210] dark:text-white">
              2026
            </span>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center px-5 pb-10 pt-8 text-center sm:px-6 sm:pt-12">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE_IN_OUT } }}
          className="font-mono text-[11px] font-bold uppercase tracking-[0.35em] text-black/50 dark:text-white/50"
        >
          Your year onchain · 2026
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.15, duration: 0.9, ease: EASE_IN_OUT } }}
          className="font-display mt-4 text-[64px] font-black leading-[0.92] tracking-[-0.04em] text-[#141210] dark:text-white sm:text-[104px]"
        >
          Chain
          <br />
          Wrapped
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.3, duration: 0.9, ease: EASE_IN_OUT } }}
          className="mt-4 max-w-md text-lg leading-snug text-black/65 dark:text-white/65 sm:mt-5"
        >
          Swaps, mints, chains. Your wallet&apos;s year as a story. Graded,
          with a persona and a poster.
        </motion.p>

        {/* wallet checker — git-wrapped style: mono kicker, pill input
            with black border, bold black pill button with amber text */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.45, duration: 0.9, ease: EASE_IN_OUT } }}
          className="mt-8 w-full sm:mt-9"
        >
          <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-black/50 dark:text-white/50">
            Check your wallet
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") play();
              }}
              placeholder="Paste a wallet address"
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 rounded-full border-2 border-black dark:border-white bg-white dark:bg-white/10 px-6 py-4 text-base font-semibold text-[#141210] dark:text-white placeholder:text-black/40 dark:placeholder:text-white/40 focus:outline-none focus:ring-4 focus:ring-[#FFB020]/40"
            />
            <button
              onClick={play}
              disabled={loading}
              className="font-display shrink-0 rounded-full bg-[#141210] px-8 py-4 dark:bg-[#FFB020] dark:text-black text-lg font-black text-[#FFB020] shadow-[0_8px_40px_rgba(20,18,16,0.3)] transition hover:brightness-110 active:scale-95 disabled:opacity-60"
            >
              {loading ? "Loading your year…" : "See my Wrapped →"}
            </button>
          </div>
          <p className="mt-3 text-xs font-medium text-black/45 dark:text-white/50 dark:text-white/50">
            No wallet connection, no signing. Empty? You get the demo wallet.
          </p>
          {activeNote && (
            <p className="mx-auto mt-2 max-w-md rounded-full border border-black/15 dark:border-white/20 bg-black/5 dark:bg-white/10 px-4 py-1.5 text-xs font-bold text-black/60 dark:text-white/60 dark:border-white/20 dark:bg-white/10 dark:text-white/70">
              {activeNote}
            </p>
          )}
          {error && (
            <p className="mt-2 text-sm font-bold text-red-700 dark:text-red-400">{error}</p>
          )}
          {sampleNote && (
            <p className="mx-auto mt-2 max-w-md rounded-full border border-black/15 dark:border-white/20 bg-black/5 dark:bg-white/10 px-4 py-1.5 text-xs font-bold text-black/60 dark:text-white/60">
              Sample data · {sampleNote}
            </p>
          )}
          {demoZeroNote && (
            <p className="mx-auto mt-2 max-w-md rounded-full border border-black/15 dark:border-white/20 bg-black/5 dark:bg-white/10 px-4 py-1.5 text-xs font-bold text-black/60 dark:text-white/60">
              {demoZeroNote}
            </p>
          )}
        </motion.div>

        {/* chain switcher */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.6, duration: 0.9, ease: EASE_IN_OUT } }}
          className="mt-7 w-full"
        >
          <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-black/50 dark:text-white/50">
            Pick your chains
          </p>
          <div
            ref={chipRowRef}
            className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:justify-center sm:overflow-visible"
          >
            {filters.map((f) => {
              const active = filter === f.id;
              const color =
                f.id === "all"
                  ? "#FFFFFF"
                  : CHAINS[f.id as keyof typeof CHAINS].color;
              return (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  data-selected={active || undefined}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                    active
                      ? "text-black"
                      : "border border-black/15 dark:border-white/20 bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/15 dark:bg-white/10 dark:border-white/20 dark:bg-white/10 dark:text-white/70 dark:hover:bg-white/20"
                  }`}
                  style={active ? { background: color } : undefined}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* feature strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 0.85, duration: 0.9, ease: EASE_IN_OUT } }}
          className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-black/50 dark:text-white/50"
        >
          <span>16 slides</span>
          <span className="h-1 w-1 rounded-full bg-black/25" />
          <span>Wallet Score 0–100</span>
          <span className="h-1 w-1 rounded-full bg-black/25" />
          <span>Shareable poster</span>
          <span className="h-1 w-1 rounded-full bg-black/25" />
          <span>No wallet connection</span>
        </motion.div>
      </div>

      {/* head to head */}
      <HeadToHead />

      {/* footer — no sponsor section, ever */}
      <footer className="relative z-10 border-t border-black/10 dark:border-white/10">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row sm:px-6">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-black/60 dark:text-white/60">
            © 2026 ChainWrapped
          </p>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/ladipoe01/chainwrapped/issues"
              target="_blank"
              rel="noreferrer"
              className="text-sm font-bold text-black/70 dark:text-white/70 underline-offset-4 hover:text-black hover:underline"
            >
              Request a feature
            </a>
            <a
              href="https://github.com/ladipoe01/chainwrapped"
              target="_blank"
              rel="noreferrer"
              className="text-sm font-bold text-black/70 dark:text-white/70 underline-offset-4 hover:text-black hover:underline"
            >
              Source code
            </a>
          </div>
        </div>
      </footer>

      {playing && stats && grade && (
        <StoryPlayer
          stats={stats}
          grade={grade}
          shareAddress={realAddress}
          shareChain={filter}
          sampleChains={sampleChains}
          onExit={() => setPlaying(false)}
        />
      )}
    </main>
  );
}
