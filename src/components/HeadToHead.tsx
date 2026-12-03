"use client";

import { useState } from "react";
import { aggregate, loadWalletYear } from "@/lib/adapters";
import { gradeWallet, type WalletGrade } from "@/lib/grading";
import { DEMO_WALLET, shortAddress } from "@/lib/mockData";
import { ALL_CHAIN_IDS } from "@/lib/types";
import type { AggregatedStats, ChainId, ChainStats } from "@/lib/types";

const CHAIN_IDS: ChainId[] = ALL_CHAIN_IDS;

function isValidAddress(a: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(a) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
}

interface Side {
  label: string;
  address: string;
  stats: AggregatedStats;
  grade: WalletGrade;
  /** true when this side's BSC numbers are labelled sample data */
  bscSample?: boolean;
}

interface Row {
  label: string;
  a: number;
  b: number;
  format: (n: number) => string;
  lowerWins?: boolean;
}

async function loadSide(addr: string): Promise<Side> {
  const trimmed = addr.trim();
  if (!trimmed) {
    const s = await loadWalletYear(DEMO_WALLET, "all");
    return {
      label: "Demo wallet",
      address: DEMO_WALLET.address,
      stats: s,
      grade: gradeWallet(s),
    };
  }
  const res = await fetch(`/api/stats?address=${encodeURIComponent(trimmed)}`);
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(j.error ?? `Stats request failed (${res.status})`);
  }
  const data = (await res.json()) as {
    address: string;
    chains: ChainStats[];
    sources?: Record<ChainId, "real" | "sample" | "zero">;
  };
  const s = aggregate(
    { year: 2026, address: data.address, chains: [] },
    (data.chains ?? []).filter((c) => CHAIN_IDS.includes(c.chain)),
  );
  return {
    label: shortAddress(data.address),
    address: data.address,
    stats: s,
    grade: gradeWallet(s),
    bscSample: data.sources?.bsc === "sample",
  };
}

/**
 * Head to Head — two wallets, one table, winner highlighted.
 * Empty inputs fall back to the demo wallet (labelled Demo); nothing
 * here ever defaults to a real person's wallet.
 */
export function HeadToHead() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<[Side, Side] | null>(null);

  const compare = async () => {
    if ((a.trim() && !isValidAddress(a.trim())) || (b.trim() && !isValidAddress(b.trim()))) {
      setError("One of those doesn't look like an EVM (0x…) or Solana address.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [sa, sb] = await Promise.all([loadSide(a), loadSide(b)]);
      setResult([sa, sb]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load those wallets.");
    } finally {
      setLoading(false);
    }
  };

  const rows: Row[] = result
    ? [
        { label: "Transactions", a: result[0].stats.txCount, b: result[1].stats.txCount, format: (n) => n.toLocaleString() },
        { label: "Volume moved", a: result[0].stats.volumeUsd, b: result[1].stats.volumeUsd, format: (n) => `$${Math.round(n).toLocaleString()}` },
        { label: "Gas paid", a: result[0].stats.feesUsd, b: result[1].stats.feesUsd, format: (n) => `$${Math.round(n).toLocaleString()}`, lowerWins: true },
        { label: "Wallet Score", a: result[0].grade.score, b: result[1].grade.score, format: (n) => `${n} / 100` },
        { label: "Win rate", a: result[0].stats.winRate, b: result[1].stats.winRate, format: (n) => `${n}%` },
        { label: "NFTs collected", a: result[0].stats.nfts.count, b: result[1].stats.nfts.count, format: (n) => n.toLocaleString() },
        { label: "Active days", a: result[0].stats.activeDays, b: result[1].stats.activeDays, format: (n) => `${n} days` },
      ]
    : [];

  return (
    <section className="relative z-10 border-t border-black/10 dark:border-white/10">
      <div className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-6 sm:py-16">
        <p className="text-center font-mono text-[11px] font-bold uppercase tracking-[0.35em] text-black/50 dark:text-white/50">
          Head to Head
        </p>
        <h2 className="font-display mt-3 text-center text-4xl font-black leading-[1.02] tracking-[-0.03em] text-[#141210] dark:text-white sm:text-5xl">
          Put your 2026 next to a friend&apos;s.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-center text-base leading-snug text-black/65 dark:text-white/65">
          Transactions, volume, gas and score. Winner takes the year.
        </p>

        {/* checker — git-wrapped arrangement: two pill inputs, "vs"
            between them, bold black pill button with amber text */}
        <div className="mt-8">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <input
              value={a}
              onChange={(e) => {
                setA(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") compare();
              }}
              placeholder="Your wallet address"
              spellCheck={false}
              autoComplete="off"
              className="w-full min-w-0 flex-1 rounded-full border-2 border-black dark:border-white bg-white dark:bg-white/10 px-6 py-4 text-base font-semibold text-[#141210] dark:text-white placeholder:text-black/40 dark:placeholder:text-white/40 focus:outline-none focus:ring-4 focus:ring-[#FFB020]/40"
            />
            <span className="font-display shrink-0 text-xl font-black italic text-black/60 dark:text-white/60">vs</span>
            <input
              value={b}
              onChange={(e) => {
                setB(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") compare();
              }}
              placeholder="Their wallet address"
              spellCheck={false}
              autoComplete="off"
              className="w-full min-w-0 flex-1 rounded-full border-2 border-black dark:border-white bg-white dark:bg-white/10 px-6 py-4 text-base font-semibold text-[#141210] dark:text-white placeholder:text-black/40 dark:placeholder:text-white/40 focus:outline-none focus:ring-4 focus:ring-[#FFB020]/40"
            />
          </div>
          <div className="mt-4 flex justify-center">
            <button
              onClick={compare}
              disabled={loading}
              className="font-display rounded-full bg-[#141210] px-10 py-4 dark:bg-[#FFB020] dark:text-black text-lg font-black text-[#FFB020] shadow-[0_8px_40px_rgba(20,18,16,0.3)] transition hover:brightness-110 active:scale-95 disabled:opacity-60"
            >
              {loading ? "Comparing…" : "Compare →"}
            </button>
          </div>
          <p className="mt-3 text-center text-xs font-medium text-black/45 dark:text-white/50">
            Leave an input empty and the demo wallet steps in for that side.
          </p>
          {error && <p className="mt-2 text-center text-sm font-bold text-red-700 dark:text-red-400">{error}</p>}
        </div>

        {/* results */}
        {result && (
          <div className="mt-10 overflow-hidden rounded-3xl border-2 border-black dark:border-white bg-white dark:bg-white/10">
            <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b-2 border-black bg-[#141210] px-4 py-3 dark:border-white/20 sm:px-6">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-white/60">
                2026 · All chains
              </span>
              <span className="text-center font-display text-sm font-black text-[#FFB020] sm:text-base">
                {result[0].label}
              </span>
              <span className="text-center font-display text-sm font-black text-white sm:text-base">
                {result[1].label}
              </span>
            </div>
            {rows.map((r) => {
              const aWins = r.lowerWins ? r.a < r.b : r.a > r.b;
              const bWins = r.lowerWins ? r.b < r.a : r.b > r.a;
              const tie = r.a === r.b;
              return (
                <div
                  key={r.label}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-black/10 dark:border-white/10 px-4 py-3 last:border-b-0 sm:px-6"
                >
                  <span className="text-sm font-bold text-black/70 dark:text-white/70 sm:text-base">{r.label}</span>
                  <span
                    className={`min-w-[92px] rounded-full px-3 py-1.5 text-center text-sm font-black tabular-nums sm:min-w-[110px] sm:text-base ${
                      !tie && aWins ? "bg-[#FFB020] text-black" : "text-black/80 dark:text-white/80"
                    }`}
                  >
                    {r.format(r.a)}
                  </span>
                  <span
                    className={`min-w-[92px] rounded-full px-3 py-1.5 text-center text-sm font-black tabular-nums sm:min-w-[110px] sm:text-base ${
                      !tie && bWins ? "bg-[#FFB020] text-black" : "text-black/80 dark:text-white/80"
                    }`}
                  >
                    {r.format(r.b)}
                  </span>
                </div>
              );
            })}
            <div className="flex flex-wrap items-center justify-center gap-2 bg-black/5 dark:bg-white/10 px-4 py-4">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-black/50 dark:text-white/50">
                Personas
              </span>
              <span className="rounded-full bg-black px-3 py-1 text-xs font-bold text-[#FFB020]">
                {result[0].label}: {result[0].grade.persona.name}
              </span>
              <span className="rounded-full bg-black px-3 py-1 text-xs font-bold text-white">
                {result[1].label}: {result[1].grade.persona.name}
              </span>
            </div>
            {(result[0].bscSample || result[1].bscSample) && (
              <p className="bg-black/5 dark:bg-white/10 px-4 py-3 text-center text-xs font-bold text-black/60 dark:text-white/60">
                Sample data · BSC figures for{" "}
                {[result[0], result[1]]
                  .filter((s) => s.bscSample)
                  .map((s) => s.label)
                  .join(" and ")}{" "}
                are sample data — no keyless BSC history exists.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
