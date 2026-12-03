"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toPng } from "html-to-image";
import type { AggregatedStats } from "@/lib/types";
import type { WalletGrade } from "@/lib/grading";
import { ShareCard } from "./ShareCard";
import { SLIDE_COUNT, SLIDE_GRADIENTS, Slide } from "./slides";

const SLIDE_MS = 6000;

interface StoryPlayerProps {
  stats: AggregatedStats;
  grade: WalletGrade;
  onExit: () => void;
}

export function StoryPlayer({ stats, grade, onExit }: StoryPlayerProps) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const indexRef = useRef(index);
  indexRef.current = index;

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
        className="relative h-[100dvh] w-full max-w-[430px] overflow-hidden md:h-[860px] md:rounded-[2.5rem] md:border md:border-white/10 md:shadow-[0_0_80px_rgba(124,58,237,0.35)]"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={() => setPaused(false)}
      >
        {/* Animated gradient background per slide */}
        <AnimatePresence>
          <motion.div
            key={index}
            className="absolute inset-0"
            style={{ background: SLIDE_GRADIENTS[index] }}
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </AnimatePresence>

        {/* soft light blobs */}
        <div className="pointer-events-none absolute -left-20 top-1/3 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-1/4 h-56 w-56 rounded-full bg-black/20 blur-3xl" />

        {/* Progress bars + exit */}
        <div className="absolute inset-x-0 top-0 z-20 px-3 pt-3">
          <div className="flex gap-1.5">
            {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
              <div
                key={i}
                className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
              >
                <div
                  className="h-full rounded-full bg-white"
                  style={{
                    width: `${
                      i < index ? 100 : i === index ? progress * 100 : 0
                    }%`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/80">
              Chainwrapped · {stats.label}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onExit();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              aria-label="Close story"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-lg font-bold text-white transition active:scale-90"
            >
              ×
            </button>
          </div>
        </div>

        {/* Slide content */}
        <div className="absolute inset-0 z-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              className="h-full w-full"
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <Slide
                index={index}
                stats={stats}
                grade={grade}
                shareCard={<ShareCard ref={shareRef} stats={stats} grade={grade} />}
                onDownload={downloadPoster}
                onReplay={() => goTo(0)}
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
