"use client";

import { motion } from "framer-motion";
import type { AggregatedStats } from "@/lib/types";
import { CHAINS } from "@/lib/types";
import type { WalletGrade } from "@/lib/grading";
import { CountUp } from "./CountUp";
import { shortAddress } from "@/lib/mockData";

export const SLIDE_COUNT = 16;

/** One gradient per slide — the Wrapped energy lives here. */
export const SLIDE_GRADIENTS = [
  "linear-gradient(165deg,#7C3AED 0%,#DB2777 55%,#F59E0B 100%)", // cover
  "linear-gradient(165deg,#0EA5E9 0%,#6366F1 60%,#A855F7 100%)", // txns
  "linear-gradient(165deg,#F59E0B 0%,#EF4444 60%,#7C3AED 100%)", // fees
  "linear-gradient(165deg,#10B981 0%,#0EA5E9 60%,#1E3A8A 100%)", // volume
  "linear-gradient(165deg,#EC4899 0%,#8B5CF6 60%,#312E81 100%)", // active
  "linear-gradient(165deg,#F97316 0%,#DB2777 60%,#4C1D95 100%)", // top tokens
  "linear-gradient(165deg,#22C55E 0%,#059669 55%,#064E3B 100%)", // best trade
  "linear-gradient(165deg,#EF4444 0%,#991B1B 60%,#1F2937 100%)", // worst trade
  "linear-gradient(165deg,#A78BFA 0%,#6D28D9 55%,#1E1B4B 100%)", // diamond hands
  "linear-gradient(165deg,#F43F5E 0%,#F59E0B 60%,#78350F 100%)", // nfts
  "linear-gradient(165deg,#38BDF8 0%,#4F46E5 60%,#0F172A 100%)", // chains
  "linear-gradient(165deg,#34D399 0%,#0D9488 55%,#134E4A 100%)", // win rate
  "linear-gradient(165deg,#FBBF24 0%,#D97706 55%,#451A03 100%)", // peak
  "linear-gradient(165deg,#8B5CF6 0%,#EC4899 55%,#111827 100%)", // score
  "linear-gradient(165deg,#FB7185 0%,#7C3AED 60%,#0F172A 100%)", // persona
  "linear-gradient(165deg,#111827 0%,#312E81 55%,#7C3AED 100%)", // share
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 260, damping: 24 } },
};

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <motion.p
      variants={item}
      className="text-[11px] font-bold uppercase tracking-[0.3em] text-white/70"
    >
      {children}
    </motion.p>
  );
}

function Big({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      variants={item}
      className="font-display text-[64px] font-black leading-[0.95] tracking-tight text-white drop-shadow-lg"
    >
      {children}
    </motion.div>
  );
}

function Sub({ children }: { children: React.ReactNode }) {
  return (
    <motion.p variants={item} className="text-lg font-medium leading-snug text-white/85">
      {children}
    </motion.p>
  );
}

function Bar({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
}) {
  return (
    <div className="w-full">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-sm font-bold text-white">{label}</span>
        <span className="text-sm font-semibold text-white/80">{value}</span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-white/20">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20, delay: 0.35 }}
        />
      </div>
    </div>
  );
}

function Shell({
  children,
  center = true,
}: {
  children: React.ReactNode;
  center?: boolean;
}) {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className={`flex h-full w-full flex-col px-7 pb-10 pt-20 ${
        center ? "justify-center" : "justify-start"
      }`}
    >
      {children}
    </motion.div>
  );
}

interface SlideProps {
  index: number;
  stats: AggregatedStats;
  grade: WalletGrade;
  shareCard: React.ReactNode;
  onDownload: () => void;
  onReplay: () => void;
}

export function Slide({ index, stats, grade, shareCard, onDownload, onReplay }: SlideProps) {
  switch (index) {
    case 0:
      return (
        <Shell>
          <Kicker>Your 2026 · On-chain</Kicker>
          <motion.h1
            variants={item}
            className="font-display mt-3 text-[54px] font-black leading-[0.95] tracking-tight text-white"
          >
            Your year,
            <br />
            Wrapped.
          </motion.h1>
          <motion.p variants={item} className="mt-4 text-lg font-medium text-white/85">
            Every swap, every mint, every chain — one story.
          </motion.p>
          <motion.div variants={item} className="mt-8 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm font-bold text-white">
              {shortAddress(stats.address)}
            </div>
            <div className="flex flex-wrap gap-2">
              {stats.chainsUsed.map((c) => (
                <span
                  key={c}
                  className="rounded-full px-3 py-1 text-xs font-bold text-black"
                  style={{ background: CHAINS[c].color }}
                >
                  {CHAINS[c].short}
                </span>
              ))}
            </div>
          </motion.div>
        </Shell>
      );

    case 1:
      return (
        <Shell>
          <Kicker>Transactions</Kicker>
          <Big>
            <CountUp to={stats.txCount} duration={1400} />
          </Big>
          <Sub>
            transactions in 2026.
            <br />
            That&apos;s about {Math.round(stats.txCount / 52)} a week, every week.
          </Sub>
          <motion.p variants={item} className="mt-6 text-sm font-semibold text-white/70">
            Active on {stats.activeDays} different days · first tx {stats.firstTxDate}
          </motion.p>
        </Shell>
      );

    case 2:
      return (
        <Shell>
          <Kicker>Gas &amp; fees</Kicker>
          <Big>
            <CountUp to={stats.feesUsd} prefix="$" duration={1400} />
          </Big>
          <Sub>paid to keep the chain moving.</Sub>
          <motion.div variants={item} className="mt-8 w-full space-y-4">
            {stats.feeBreakdown.map((f) => (
              <Bar
                key={f.chain}
                label={`${CHAINS[f.chain].short} · ${f.native} ${f.symbol}`}
                value={`$${f.usd.toLocaleString()}`}
                pct={Math.max(6, (f.usd / Math.max(1, stats.feesUsd)) * 100)}
                color={CHAINS[f.chain].color}
              />
            ))}
          </motion.div>
        </Shell>
      );

    case 3:
      return (
        <Shell>
          <Kicker>Volume moved</Kicker>
          <Big>
            <CountUp to={stats.volumeUsd} prefix="$" duration={1500} />
          </Big>
          <Sub>
            flowed through this wallet in 2026 — across {stats.chainsUsed.length}{" "}
            {stats.chainsUsed.length === 1 ? "chain" : "chains"}.
          </Sub>
          <motion.p variants={item} className="mt-6 text-sm font-semibold text-white/70">
            Net realised P&amp;L:{" "}
            <span className={stats.realizedPnlUsd >= 0 ? "text-emerald-300" : "text-red-300"}>
              {stats.realizedPnlUsd >= 0 ? "+" : "−"}${Math.abs(stats.realizedPnlUsd).toLocaleString()}
            </span>
          </motion.p>
        </Shell>
      );

    case 4:
      return (
        <Shell>
          <Kicker>Most active</Kicker>
          <motion.h2
            variants={item}
            className="font-display mt-2 text-[52px] font-black leading-[0.95] text-white"
          >
            {stats.mostActiveMonth}
          </motion.h2>
          <Sub>
            your busiest month — {stats.mostActiveMonthTxns} transactions.
          </Sub>
          <motion.div
            variants={item}
            className="mt-8 rounded-3xl bg-black/25 p-5"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/60">
              Single busiest day
            </p>
            <p className="font-display mt-1 text-3xl font-black text-white">
              {stats.mostActiveDay}
            </p>
            <p className="mt-1 text-sm font-medium text-white/80">
              {stats.mostActiveDayTxns} transactions in one day. Touch grass? Never heard of it.
            </p>
          </motion.div>
        </Shell>
      );

    case 5: {
      const max = Math.max(...stats.topTokens.map((t) => t.volumeUsd), 1);
      return (
        <Shell>
          <Kicker>Top tokens by volume</Kicker>
          <motion.div variants={item} className="mt-6 w-full space-y-5">
            {stats.topTokens.map((t, i) => (
              <div key={t.symbol}>
                <div className="mb-1 flex items-baseline gap-2">
                  <span className="font-display text-2xl font-black text-white">
                    {i + 1}.
                  </span>
                  <span className="text-xl font-black text-white">{t.symbol}</span>
                  <span className="ml-auto text-sm font-semibold text-white/80">
                    ${t.volumeUsd.toLocaleString()}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-white/20">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: t.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(t.volumeUsd / max) * 100}%` }}
                    transition={{ type: "spring", stiffness: 120, damping: 20, delay: 0.3 + i * 0.15 }}
                  />
                </div>
              </div>
            ))}
          </motion.div>
          <motion.p variants={item} className="mt-8 text-sm font-semibold text-white/70">
            {stats.distinctTokens} different tokens touched all year.
          </motion.p>
        </Shell>
      );
    }

    case 6:
      return (
        <Shell>
          <Kicker>Best trade of the year</Kicker>
          <Big>
            <CountUp to={stats.bestTrade.pnlPct} prefix="+" suffix="%" duration={1300} />
          </Big>
          <motion.p variants={item} className="font-display mt-2 text-3xl font-black text-white">
            {stats.bestTrade.pair}
          </motion.p>
          <Sub>
            +${stats.bestTrade.pnlUsd.toLocaleString()} in the green · {stats.bestTrade.date}.
            <br />
            Chef&apos;s kiss. Do it again next year.
          </Sub>
        </Shell>
      );

    case 7:
      return (
        <Shell>
          <Kicker>Worst trade of the year</Kicker>
          <Big>
            <CountUp to={stats.worstTrade.pnlPct} suffix="%" duration={1300} />
          </Big>
          <motion.p variants={item} className="font-display mt-2 text-3xl font-black text-white">
            {stats.worstTrade.pair}
          </motion.p>
          <Sub>
            −${Math.abs(stats.worstTrade.pnlUsd).toLocaleString()} · {stats.worstTrade.date}.
            <br />
            We don&apos;t talk about this one. Except we just did.
          </Sub>
        </Shell>
      );

    case 8:
      return (
        <Shell>
          <Kicker>Diamond hands</Kicker>
          <Big>
            <CountUp to={stats.longestHold.days} suffix=" days" duration={1400} />
          </Big>
          <motion.p variants={item} className="font-display mt-2 text-3xl font-black text-white">
            holding {stats.longestHold.symbol}
          </motion.p>
          <Sub>
            Bought {stats.longestHold.bought}
            {stats.longestHold.stillHeld ? " — and still holding." : "."}
            <br />
            Paper hands could never.
          </Sub>
        </Shell>
      );

    case 9:
      return (
        <Shell>
          <Kicker>NFTs collected</Kicker>
          <Big>
            <CountUp to={stats.nfts.count} duration={1300} />
          </Big>
          <Sub>
            NFTs across {stats.nfts.collections} collections.
          </Sub>
          <motion.div variants={item} className="mt-8 rounded-3xl bg-black/25 p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/60">
              Most collected
            </p>
            <p className="font-display mt-1 text-2xl font-black text-white">
              {stats.nfts.topCollection}
            </p>
            <p className="mt-1 text-sm font-medium text-white/80">
              {stats.nfts.topCollectionCount} in the collection. A real collector.
            </p>
          </motion.div>
        </Shell>
      );

    case 10:
      return (
        <Shell>
          <Kicker>Chains &amp; protocols</Kicker>
          <motion.div variants={item} className="mt-4 flex flex-wrap gap-2">
            {stats.chainsUsed.map((c) => (
              <span
                key={c}
                className="rounded-full px-4 py-2 text-sm font-black text-black"
                style={{ background: CHAINS[c].color }}
              >
                {CHAINS[c].name}
              </span>
            ))}
          </motion.div>
          <motion.div variants={item} className="mt-6 w-full">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/60">
              {stats.protocols.length} protocols touched
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.protocols.map((p) => (
                <span
                  key={p}
                  className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold text-white"
                >
                  {p}
                </span>
              ))}
            </div>
          </motion.div>
        </Shell>
      );

    case 11:
      return (
        <Shell>
          <Kicker>Win rate</Kicker>
          <Big>
            <CountUp to={stats.winRate} suffix="%" duration={1400} />
          </Big>
          <Sub>
            of your trades ended in profit — {stats.profitableTrades} of{" "}
            {stats.totalTrades}.
          </Sub>
          <motion.div variants={item} className="mt-8 w-full">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-red-400/40">
              <motion.div
                className="h-full bg-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${stats.winRate}%` }}
                transition={{ type: "spring", stiffness: 90, damping: 20, delay: 0.4 }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs font-bold text-white/70">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" />
                {stats.profitableTrades} wins
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-400" />
                {stats.totalTrades - stats.profitableTrades} losses
              </span>
            </div>
          </motion.div>
        </Shell>
      );

    case 12:
      return (
        <Shell>
          <Kicker>Portfolio peak</Kicker>
          <Big>
            <CountUp to={stats.peakValueUsd} prefix="$" duration={1500} />
          </Big>
          <Sub>
            your portfolio&apos;s highest value — {stats.peakDate}.
          </Sub>
          <motion.p variants={item} className="mt-6 text-sm font-semibold text-white/70">
            Screenshot it. Frame it. Tell the grandkids.
          </motion.p>
        </Shell>
      );

    case 13: {
      const rows: { label: string; value: number }[] = [
        { label: "Activity", value: grade.subs.activity },
        { label: "Profitability", value: grade.subs.profitability },
        { label: "Diversification", value: grade.subs.diversification },
        { label: "Diamond Hands", value: grade.subs.diamondHands },
        { label: "Explorer", value: grade.subs.explorer },
      ];
      return (
        <Shell center={false}>
          <Kicker>Wallet Score</Kicker>
          <div className="mt-3 flex items-end gap-4">
            <motion.span
              variants={item}
              className="font-display text-[88px] font-black leading-none text-white"
            >
              <CountUp to={grade.score} duration={1500} />
            </motion.span>
            <motion.span
              variants={item}
              className="font-display mb-2 rounded-2xl bg-white px-3 py-1 text-3xl font-black text-purple-700"
            >
              {grade.letter}
            </motion.span>
            <motion.span variants={item} className="mb-3 text-sm font-bold text-white/70">
              / 100
            </motion.span>
          </div>
          <motion.div variants={item} className="mt-6 w-full space-y-4">
            {rows.map((r) => (
              <Bar
                key={r.label}
                label={r.label}
                value={`${r.value}`}
                pct={r.value}
                color="#FFFFFF"
              />
            ))}
          </motion.div>
        </Shell>
      );
    }

    case 14:
      return (
        <Shell>
          <Kicker>Your 2026 persona</Kicker>
          <motion.h2
            variants={item}
            className="font-display mt-3 text-[48px] font-black leading-[1.0] text-white"
          >
            {grade.persona.name}
          </motion.h2>
          <motion.p
            variants={item}
            className="mt-2 text-xl font-bold text-white/90"
          >
            {grade.persona.tagline}
          </motion.p>
          <motion.p variants={item} className="mt-5 text-base leading-relaxed text-white/85">
            {grade.persona.summary}
          </motion.p>
        </Shell>
      );

    case 15:
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-5 px-6 pb-8 pt-16">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[11px] font-bold uppercase tracking-[0.3em] text-white/70"
          >
            Share your Wrapped
          </motion.p>
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 22, delay: 0.15 }}
            className="origin-center scale-[0.62]"
          >
            {shareCard}
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.3 } }}
            className="flex w-full max-w-[320px] flex-col gap-2"
          >
            <button
              onClick={onDownload}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="w-full rounded-full bg-white py-3.5 text-base font-black text-purple-700 transition active:scale-95"
            >
              Download poster PNG
            </button>
            <button
              onClick={onReplay}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="w-full rounded-full bg-white/15 py-3 text-sm font-bold text-white transition active:scale-95"
            >
              Replay Wrapped
            </button>
          </motion.div>
        </div>
      );

    default:
      return null;
  }
}
