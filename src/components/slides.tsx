"use client";

import { motion } from "framer-motion";
import type { AggregatedStats } from "@/lib/types";
import { CHAINS } from "@/lib/types";
import type { WalletGrade } from "@/lib/grading";
import { CountUp } from "./CountUp";
import { shortAddress } from "@/lib/mockData";
import { SLIDE_THEMES, getSlideThemes, slideVars } from "@/lib/theme";
import { useTheme } from "@/lib/theme-mode";
import { EASE_IN_OUT } from "@/lib/motion";

export const SLIDE_COUNT = 16;

/**
 * Copy rule (second design pass): short, punchy lines only — no hyphens,
 * no filler words. Every word earns its place. Stats and meaning never
 * change, only the wording gets tighter.
 *
 * Motion rule: slow and calm. Staggers, glides, bars and count-ups all run
 * noticeably longer than the first pass, on the same ease-in-out curve.
 */

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.14, delayChildren: 0.15 } },
};

const item = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.9, ease: EASE_IN_OUT },
  },
};

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <motion.p
      variants={item}
      className="font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--accent)]"
    >
      {children}
    </motion.p>
  );
}

/** Hero numbers in Archivo 900 — heavy, tight, tabular so digits hold still. */
function Big({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      variants={item}
      className="font-display text-[84px] font-black leading-[0.95] tracking-[-0.05em] text-[var(--ink)] tabular-nums"
    >
      {children}
    </motion.div>
  );
}

function Sub({ children }: { children: React.ReactNode }) {
  return (
    <motion.p
      variants={item}
      className="text-lg font-medium leading-snug text-[var(--ink-85)]"
    >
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
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm font-bold text-[var(--ink)]">{label}</span>
        <span className="text-sm font-semibold text-[var(--ink-70)]">{value}</span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--track)]">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1.6, ease: EASE_IN_OUT, delay: 0.6 }}
        />
      </div>
    </div>
  );
}

function Shell({
  children,
  center = true,
  theme,
}: {
  children: React.ReactNode;
  center?: boolean;
  theme: (typeof SLIDE_THEMES)[number];
}) {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      style={slideVars(theme)}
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
  onShare?: () => void;
  shareCopied?: boolean;
}

export function Slide({ index, stats, grade, shareCard, onDownload, onReplay, onShare, shareCopied }: SlideProps) {
  const { mode } = useTheme();
  const theme = getSlideThemes(mode)[index];
  switch (index) {
    case 0:
      return (
        <Shell theme={theme}>
          <Kicker>Your 2026 · Onchain</Kicker>
          <motion.h1
            variants={item}
            className="font-display mt-3 text-[68px] font-black leading-[0.92] tracking-[-0.04em] text-[var(--ink)]"
          >
            Your year,
            <br />
            Wrapped.
          </motion.h1>
          <motion.p
            variants={item}
            className="mt-4 text-lg font-medium text-[var(--ink-85)]"
          >
            Swaps. Mints. Chains. One story.
          </motion.p>
          <motion.div variants={item} className="mt-8 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--card)] px-4 py-2 text-sm font-bold text-[var(--ink)]">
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
        <Shell theme={theme}>
          <Kicker>Transactions</Kicker>
          <Big>
            <CountUp to={stats.txCount} duration={2600} />
          </Big>
          <Sub>
            transactions in 2026.
            <br />
            About {Math.round(stats.txCount / 52)} a week. Every week.
          </Sub>
          <motion.p
            variants={item}
            className="mt-6 text-sm font-semibold text-[var(--ink-70)]"
          >
            Active {stats.activeDays} days · first tx {stats.firstTxDate}
          </motion.p>
        </Shell>
      );

    case 2:
      return (
        <Shell theme={theme}>
          <Kicker>Gas &amp; fees</Kicker>
          <Big>
            <CountUp to={stats.feesUsd} prefix="$" duration={2600} />
          </Big>
          <Sub>Paid to keep the chain moving.</Sub>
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
        <Shell theme={theme}>
          <Kicker>Volume moved</Kicker>
          <Big>
            <CountUp to={stats.volumeUsd} prefix="$" duration={2800} />
          </Big>
          <Sub>
            Moved through this wallet in 2026. Across {stats.chainsUsed.length}{" "}
            {stats.chainsUsed.length === 1 ? "chain" : "chains"}.
          </Sub>
          <motion.p
            variants={item}
            className="mt-6 text-sm font-semibold text-[var(--ink-70)]"
          >
            Net realised P&amp;L:{" "}
            <span className={stats.realizedPnlUsd >= 0 ? "text-emerald-300" : "text-red-300"}>
              {stats.realizedPnlUsd >= 0 ? "+" : "−"}${Math.abs(stats.realizedPnlUsd).toLocaleString()}
            </span>
          </motion.p>
        </Shell>
      );

    case 4:
      return (
        <Shell theme={theme}>
          <Kicker>Most active</Kicker>
          <motion.h2
            variants={item}
            className="font-display mt-2 text-[56px] font-black leading-[0.95] tracking-[-0.04em] text-[var(--ink)]"
          >
            {stats.mostActiveMonth}
          </motion.h2>
          <Sub>
            Your busiest month. {stats.mostActiveMonthTxns} transactions.
          </Sub>
          <motion.div
            variants={item}
            className="mt-8 rounded-3xl bg-[var(--card)] p-5"
          >
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--ink-60)]">
              Busiest day
            </p>
            <p className="font-display mt-1 text-3xl font-black text-[var(--ink)]">
              {stats.mostActiveDay}
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--ink-80)]">
              {stats.mostActiveDayTxns} transactions in one day. Touch grass? Never heard of it.
            </p>
          </motion.div>
        </Shell>
      );

    case 5: {
      const max = Math.max(...stats.topTokens.map((t) => t.volumeUsd), 1);
      return (
        <Shell theme={theme}>
          <Kicker>Top tokens by volume</Kicker>
          <motion.div variants={item} className="mt-6 w-full space-y-5">
            {stats.topTokens.map((t, i) => (
              <div key={t.symbol}>
                <div className="mb-1.5 flex items-baseline gap-2">
                  <span className="font-display text-2xl font-black text-[var(--ink)]">
                    {i + 1}.
                  </span>
                  <span className="text-xl font-bold text-[var(--ink)]">{t.symbol}</span>
                  <span className="ml-auto text-sm font-semibold text-[var(--ink-80)]">
                    ${t.volumeUsd.toLocaleString()}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--track)]">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: t.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(t.volumeUsd / max) * 100}%` }}
                    transition={{ duration: 1.6, ease: EASE_IN_OUT, delay: 0.6 + i * 0.2 }}
                  />
                </div>
              </div>
            ))}
          </motion.div>
          <motion.p
            variants={item}
            className="mt-8 text-sm font-semibold text-[var(--ink-70)]"
          >
            {stats.distinctTokens} tokens touched this year.
          </motion.p>
        </Shell>
      );
    }

    case 6:
      return (
        <Shell theme={theme}>
          <Kicker>Best trade of the year</Kicker>
          <Big>
            <CountUp to={stats.bestTrade.pnlPct} prefix="+" suffix="%" duration={2400} />
          </Big>
          <motion.p
            variants={item}
            className="font-display mt-2 text-3xl font-black text-[var(--ink)]"
          >
            {stats.bestTrade.pair}
          </motion.p>
          <Sub>
            +${stats.bestTrade.pnlUsd.toLocaleString()} in the green · {stats.bestTrade.date}.
            <br />
            Chef&apos;s kiss. Run it back.
          </Sub>
        </Shell>
      );

    case 7:
      return (
        <Shell theme={theme}>
          <Kicker>Worst trade of the year</Kicker>
          <Big>
            <CountUp to={stats.worstTrade.pnlPct} suffix="%" duration={2400} />
          </Big>
          <motion.p
            variants={item}
            className="font-display mt-2 text-3xl font-black text-[var(--ink)]"
          >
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
        <Shell theme={theme}>
          <Kicker>Diamond hands</Kicker>
          <Big>
            <CountUp to={stats.longestHold.days} suffix=" days" duration={2600} />
          </Big>
          <motion.p
            variants={item}
            className="font-display mt-2 text-3xl font-black text-[var(--ink)]"
          >
            holding {stats.longestHold.symbol}
          </motion.p>
          <Sub>
            Bought {stats.longestHold.bought}
            {stats.longestHold.stillHeld ? ". Still holding." : "."}
            <br />
            Paper hands could never.
          </Sub>
        </Shell>
      );

    case 9:
      return (
        <Shell theme={theme}>
          <Kicker>NFTs collected</Kicker>
          <Big>
            <CountUp to={stats.nfts.count} duration={2400} />
          </Big>
          <Sub>
            NFTs across {stats.nfts.collections} collections.
          </Sub>
          <motion.div variants={item} className="mt-8 rounded-3xl bg-[var(--card)] p-5">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--ink-60)]">
              Most collected
            </p>
            <p className="font-display mt-1 text-2xl font-black text-[var(--ink)]">
              {stats.nfts.topCollection}
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--ink-80)]">
              {stats.nfts.topCollectionCount} in one collection. A real collector.
            </p>
          </motion.div>
        </Shell>
      );

    case 10:
      return (
        <Shell theme={theme}>
          <Kicker>Chains &amp; protocols</Kicker>
          <motion.div variants={item} className="mt-4 flex flex-wrap gap-2">
            {stats.chainsUsed.map((c) => (
              <span
                key={c}
                className="rounded-full px-4 py-2 text-sm font-bold text-black"
                style={{ background: CHAINS[c].color }}
              >
                {CHAINS[c].name}
              </span>
            ))}
          </motion.div>
          <motion.div variants={item} className="mt-6 w-full">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--ink-60)]">
              {stats.protocols.length} protocols touched
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.protocols.map((p) => (
                <span
                  key={p}
                  className="rounded-full bg-[var(--card)] px-3 py-1.5 text-sm font-semibold text-[var(--ink)]"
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
        <Shell theme={theme}>
          <Kicker>Win rate</Kicker>
          <Big>
            <CountUp to={stats.winRate} suffix="%" duration={2600} />
          </Big>
          <Sub>
            of your trades ended in profit. {stats.profitableTrades} of{" "}
            {stats.totalTrades}.
          </Sub>
          <motion.div variants={item} className="mt-8 w-full">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-[var(--track)]">
              <motion.div
                className="h-full bg-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${stats.winRate}%` }}
                transition={{ duration: 1.6, ease: EASE_IN_OUT, delay: 0.7 }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs font-bold text-[var(--ink-70)]">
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
        <Shell theme={theme}>
          <Kicker>Portfolio peak</Kicker>
          <Big>
            <CountUp to={stats.peakValueUsd} prefix="$" duration={2800} />
          </Big>
          <Sub>
            Your portfolio&apos;s highest value. {stats.peakDate}.
          </Sub>
          <motion.p
            variants={item}
            className="mt-6 text-sm font-semibold text-[var(--ink-70)]"
          >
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
        <Shell theme={theme} center={false}>
          <Kicker>Wallet Score</Kicker>
          <div className="mt-3 flex items-end gap-4">
            <motion.span
              variants={item}
              className="font-display text-[88px] font-black leading-none tracking-[-0.05em] text-[var(--ink)] tabular-nums"
            >
              <CountUp to={grade.score} duration={2800} />
            </motion.span>
            <motion.span
              variants={item}
              className="font-display mb-2 rounded-2xl bg-[var(--accent)] px-3 py-1 text-3xl font-black text-[var(--on-accent)]"
            >
              {grade.letter}
            </motion.span>
            <motion.span
              variants={item}
              className="mb-3 text-sm font-bold text-[var(--ink-70)]"
            >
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
                color="var(--accent)"
              />
            ))}
          </motion.div>
        </Shell>
      );
    }

    case 14:
      return (
        <Shell theme={theme}>
          <Kicker>Your 2026 persona</Kicker>
          <motion.h2
            variants={item}
            className="font-display mt-3 text-[54px] font-black leading-[1.0] tracking-[-0.04em] text-[var(--ink)]"
          >
            {grade.persona.name}
          </motion.h2>
          <motion.p
            variants={item}
            className="mt-2 text-xl font-bold text-[var(--ink-85)]"
          >
            {grade.persona.tagline}
          </motion.p>
          <motion.p
            variants={item}
            className="mt-5 text-base leading-relaxed text-[var(--ink-85)]"
          >
            {grade.persona.summary}
          </motion.p>
        </Shell>
      );

    case 15:
      return (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-5 px-6 pb-8 pt-16"
          style={slideVars(theme)}
        >
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE_IN_OUT } }}
            className="font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--accent)]"
          >
            Share your Wrapped
          </motion.p>
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: EASE_IN_OUT, delay: 0.25 }}
            style={{ width: 360 * 0.62, height: 640 * 0.62 }}
            className="relative overflow-hidden"
          >
            {/* fixed layout box: the poster is 360x640 scaled to 0.62, so the
                box reserves exactly its visual size — the old scale-[0.62]
                class left the full 640px in layout and pushed the column
                over the header */}
            <div
              className="absolute left-0 top-0"
              style={{ transform: "scale(0.62)", transformOrigin: "top left" }}
            >
              {shareCard}
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE_IN_OUT, delay: 0.5 } }}
            className="flex w-full max-w-[320px] flex-col gap-2"
          >
            <button
              onClick={onDownload}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="w-full rounded-full bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--on-accent)] transition active:scale-95"
            >
              Download poster
            </button>
            <button
              onClick={onShare}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="w-full rounded-full bg-[var(--card)] py-3 text-sm font-bold text-[var(--ink)] transition active:scale-95"
            >
              {shareCopied ? "Share link copied ✓" : "Copy share link"}
            </button>
            <button
              onClick={onReplay}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="w-full rounded-full bg-[var(--card)] py-3 text-sm font-bold text-[var(--ink)] transition active:scale-95"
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
