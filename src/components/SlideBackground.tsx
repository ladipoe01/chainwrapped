"use client";

import { memo } from "react";
import { getSlideThemes } from "@/lib/theme";
import { useTheme } from "@/lib/theme-mode";
import { BG_FADE_MS, EASE_IN_OUT_CSS } from "@/lib/motion";

/**
 * The slide backgrounds, rendered ONCE and never remounted.
 *
 * Bug this fixes: the old background was a framer-motion div keyed by slide
 * that animated `scale: 1.06 -> 1` and `opacity: 0 -> 1` for 0.6s on every
 * slide entry — exactly while the count-up was running. Scaling a painted
 * gradient stretches its colour stops and fading it in over the black frame
 * darkens the hue, so the colours visibly drifted while the numbers ticked.
 *
 * Here every slide's background is a static layer: one flat colour, a ghost
 * outline word and a sparkle, all fixed at mount. The ONLY change a
 * background ever makes is a 900ms opacity crossfade when `index` changes.
 * Count-ups and the 60fps progress timer re-render the player above this
 * layer, but this component is memoized on `index` alone, so those renders
 * never touch it.
 */
const GRAIN =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden
      style={{ display: "block" }}
    >
      <path
        d="M50 0 C56 34 66 44 100 50 C66 56 56 66 50 100 C44 66 34 56 0 50 C34 44 44 34 50 0 Z"
        fill={color}
      />
    </svg>
  );
}

const SPARKLE_SIZE = [52, 40, 58];

export const SlideBackground = memo(function SlideBackground({
  index,
}: {
  index: number;
}) {
  // Theme-aware: light mode swaps the black slide backgrounds for warm
  // paper (same accents). Context changes re-render memo components,
  // so the backgrounds follow the toggle.
  const { mode } = useTheme();
  const SLIDE_THEMES = getSlideThemes(mode);
  return (
    <div className="absolute inset-0" aria-hidden>
      {SLIDE_THEMES.map((t, i) => (
        <div
          key={i}
          className="absolute inset-0 overflow-hidden"
          style={{
            backgroundColor: t.bg,
            opacity: i === index ? 1 : 0,
            transition: `opacity ${BG_FADE_MS}ms ${EASE_IN_OUT_CSS}`,
            willChange: "opacity",
          }}
        >
          {/* ghost outline word — cropped by the frame, static */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className="font-display whitespace-nowrap font-black"
              style={{
                fontSize: 190,
                letterSpacing: "-0.02em",
                lineHeight: 1,
                color: "transparent",
                WebkitTextStroke: `2px ${t.ghostStroke}`,
                transform: "rotate(-8deg)",
              }}
            >
              {t.ghost}
            </span>
          </div>
          {/* one accent sparkle, bottom-right corner */}
          <div
            className="absolute"
            style={{ right: 22, bottom: 26, opacity: 0.9 }}
          >
            <Sparkle size={SPARKLE_SIZE[i % 3]} color={t.accent} />
          </div>
        </div>
      ))}

      {/* film grain — one static layer over every background, never animated */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{ backgroundImage: `url("${GRAIN}")` }}
      />
    </div>
  );
});
