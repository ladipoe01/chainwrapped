"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toPng } from "html-to-image";
import type { AggregatedStats, ChainFilter, ChainId } from "@/lib/types";
import type { WalletGrade } from "@/lib/grading";
import { ShareCard } from "./ShareCard";
import { SlideBackground } from "./SlideBackground";
import { SLIDE_COUNT, Slide } from "./slides";
import { getSlideThemes } from "@/lib/theme";
import { ThemeToggle, useTheme } from "@/lib/theme-mode";
import { EASE_IN_OUT } from "@/lib/motion";

/** Auto-advance pacing (ms per slide) — 8s, in git-wrapped's own range
    (its demo runs ~4s cover, ~6s intro, ~12s for long animated slides).
    Slow and calm, not brisk. */
const SLIDE_MS = 8000;

interface StoryPlayerProps {
  stats: AggregatedStats;
  grade: WalletGrade;
  onExit: () => void;
  /** real address this story is about ("" = demo) — drives the share link */
  shareAddress?: string;
  shareChain?: ChainFilter;
  /** chains whose stats are labelled sample data (mock fallback) */
  sampleChains?: ChainId[];
}

export function StoryPlayer({
  stats,
  grade,
  onExit,
  shareAddress = "",
  shareChain = "all",
  sampleChains = [],
}: StoryPlayerProps) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);
  const { mode } = useTheme();

  const isSample = sampleChains.some((c) => stats.chainIds.includes(c));

  const shareUrl = useCallback(() => {
    const base = typeof window !== "undefined" ? window.location.origin : "https://chainwrapped.vercel.app";
    if (!shareAddress) return `${base}/`;
    const chain = shareChain === "all" ? "" : `&chain=${shareChain}`;
    return `${base}/?address=${encodeURIComponent(shareAddress)}${chain}`;
  }, [shareAddress, shareChain]);

  const copyShareLink = useCallback(async () => {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, [shareUrl]);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const indexRef = useRef(index);
  indexRef.current = index;

  const theme = getSlideThemes(mode)[index];

  const goTo = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(SLIDE_COUNT - 1, next)));
    setProgress(0);
  }, []);

  const next = useCallback(() => {
    if (indexRef.current < SLIDE_COUNT - 1) goTo(indexRef.current + 1);
    else setProgress(1);
  }, [goTo]);

  const prev = useCallback(() => {
    if (indexRef.current > 0) goTo(indexRef.current - 1);
    else setProgress(0);
  }, [goTo]);

  // Auto-advance driven by requestAnimationFrame so hold-to-pause is exact.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (!pausedRef.current) {
        setProgress((p) => {
          const np = p + dt / SLIDE_MS;
          if (np >= 1) {
            if (indexRef.current < SLIDE_COUNT - 1) {
              goTo(indexRef.current + 1);
              return 0;
            }
            return 1;
          }
          return np;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [goTo]);

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onExit]);

  // Tap vs hold: quick tap navigates, holding pauses.
  const downAt = useRef(0);
  const downX = useRef(0);
  const onPointerDown = (e: React.PointerEvent) => {
    downAt.current = performance.now();
    downX.current = e.clientX;
    setPaused(true);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const held = performance.now() - downAt.current;
    setPaused(false);
    if (held > 250) return; // it was a hold, not a tap
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < 0.3) prev();
    else next();
  };

  const downloadPoster = useCallback(async () => {
    if (!shareRef.current || downloading) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(shareRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const a = document.createElement("a");
      a.download = `chainwrapped-2026-${grade.letter}-${grade.score}.png`;
      a.href = dataUrl;
      a.click();
    } finally {
      setDownloading(false);
    }
  }, [downloading, grade.letter, grade.score]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div
        className="relative h-[100dvh] w-full max-w-[430px] overflow-hidden md:h-[min(920px,100dvh-32px)] md:max-w-[500px] md:rounded-[2.5rem] md:border md:border-white/10 md:shadow-[0_0_90px_rgba(0,0,0,0.6)]"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={() => setPaused(false)}
      >
        {/* Static layered backgrounds — one flat colour per slide, crossfading
            on slide change only. Memoized on `index`: the 60fps progress
            timer and count-ups above never re-render this layer. */}
        <SlideBackground index={index} />

        {/* Progress bars + exit — ink follows the slide's theme */}
        <div className="absolute inset-x-0 top-0 z-20 px-3 pt-3">
          <div className="flex gap-1.5">
            {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
              <div
                key={i}
                className="h-1 flex-1 overflow-hidden rounded-full"
                style={{ backgroundColor: theme.track }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: theme.ink,
                    width: `${
                      i < index ? 100 : i === index ? progress * 100 : 0
                    }%`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between px-1">
            <span
              className="font-mono text-[11px] font-bold uppercase tracking-[0.25em]"
              style={{ color: theme.ink, opacity: 0.8 }}
            >
              Chainwrapped · {stats.label}
            </span>
            <span className="flex items-center gap-2">
              {isSample && (
                <span className="rounded-full bg-[#FFB020] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-black">
                  Sample data
                </span>
              )}
              <span
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <ThemeToggle className="!h-8 !w-8 border-0" />
              </span>
              <button
              onClick={(e) => {
                e.stopPropagation();
                onExit();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              aria-label="Close story"
              className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-bold transition active:scale-90"
              style={{ backgroundColor: theme.card, color: theme.ink }}
            >
              ×
            </button>
            </span>
          </div>
        </div>

        {/* Slide content — one slow, smooth ease-in-out glide per change */}
        <div className="absolute inset-0 z-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              className="h-full w-full"
              initial={{ opacity: 0, x: 32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -32 }}
              transition={{ duration: 0.9, ease: EASE_IN_OUT }}
            >
              <Slide
                index={index}
                stats={stats}
                grade={grade}
                shareCard={<ShareCard ref={shareRef} stats={stats} grade={grade} />}
                onDownload={downloadPoster}
                onReplay={() => goTo(0)}
                onShare={copyShareLink}
                shareCopied={copied}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* paused hint */}
        {paused && (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
            <span className="rounded-full bg-black/40 px-4 py-1.5 text-xs font-bold text-white">
              Paused — hold to pause, tap sides to move
            </span>
          </div>
        )}

        {/* downloading state */}
        {downloading && (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
            <span className="rounded-full bg-black/50 px-4 py-1.5 text-xs font-bold text-white">
              Making your poster…
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
