import type { CSSProperties } from "react";

/**
 * The ChainWrapped visual system — black duotone, OUR palette.
 *
 * One flat colour per slide, no gradients. The story is black first:
 * near-black backgrounds (#0A0B0D) with a single accent colour per slide
 * and white ink — black + accent is the whole palette.
 *
 * The accent family is ChainWrapped's own: warm amber / gold / ember,
 * the wallet-and-BNB world, derived from one primary — ChainWrapped
 * amber #FFB020. No lime, no git-wrapped rainbow: every slide accent
 * lives in the warm amber → gold → ember → coral spectrum, so the
 * whole story reads as one product. The cover is amber on black ink —
 * our loud exception, not theirs.
 *
 * LIGHT MODE: the same accents, but slide backgrounds go paper
 * (#F4EFE6) with black ink — the landing's warm paper feel, carried
 * into the story. The cover stays amber in both modes.
 */
export interface SlideTheme {
  /** flat slide background */
  bg: string;
  /** main text colour */
  ink: string;
  ink85: string;
  ink80: string;
  ink70: string;
  ink60: string;
  ink50: string;
  /** the slide's one accent colour */
  accent: string;
  /** text that sits on the accent */
  onAccent: string;
  /** bar-track fill (ink at low opacity) */
  track: string;
  /** card / chip fill (ink at low opacity) */
  card: string;
  /** ghost outline word painted behind the content */
  ghost: string;
  /** ghost word outline colour (ink at ~14%) */
  ghostStroke: string;
}

const INK = "#141210";
const PAPER = "#FFFFFF";
/** The story's base black. */
const BLACK = "#0A0B0D";

const ON_DARK = {
  ink: PAPER,
  ink85: "rgba(255,255,255,0.85)",
  ink80: "rgba(255,255,255,0.8)",
  ink70: "rgba(255,255,255,0.7)",
  ink60: "rgba(255,255,255,0.6)",
  ink50: "rgba(255,255,255,0.5)",
  track: "rgba(255,255,255,0.18)",
  card: "rgba(255,255,255,0.12)",
  ghostStroke: "rgba(255,255,255,0.16)",
};

const ON_LIGHT = {
  ink: INK,
  ink85: "rgba(20,18,16,0.85)",
  ink80: "rgba(20,18,16,0.8)",
  ink70: "rgba(20,18,16,0.7)",
  ink60: "rgba(20,18,16,0.6)",
  ink50: "rgba(20,18,16,0.5)",
  track: "rgba(20,18,16,0.16)",
  card: "rgba(20,18,16,0.10)",
  ghostStroke: "rgba(20,18,16,0.14)",
};

/** ChainWrapped amber — the primary accent. Warm gold, wallet world. */
export const AMBER = "#FFB020";
/** Own gold (not BSC's brand yellow). */
export const GOLD = "#F2C200";
export const EMBER = "#FF7A1A";
export const CORAL = "#FF6B4A";
export const HONEY = "#FFC94D";
export const INK_HEX = INK;
export const PAPER_HEX = "#F4EFE6";
export const BLACK_HEX = BLACK;

export const SLIDE_THEMES: SlideTheme[] = [
  { bg: AMBER, accent: INK, onAccent: AMBER, ghost: "2026", ...ON_LIGHT }, // 0 cover — amber + black ink, our loud exception
  { bg: BLACK, accent: AMBER, onAccent: INK, ghost: "TXNS", ...ON_DARK }, // 1 transactions
  { bg: BLACK, accent: EMBER, onAccent: INK, ghost: "GAS", ...ON_DARK }, // 2 fees
  { bg: BLACK, accent: GOLD, onAccent: INK, ghost: "FLOW", ...ON_DARK }, // 3 volume
  { bg: BLACK, accent: CORAL, onAccent: "#FFFFFF", ghost: "GRIND", ...ON_DARK }, // 4 most active
  { bg: BLACK, accent: HONEY, onAccent: INK, ghost: "BAGS", ...ON_DARK }, // 5 top tokens
  { bg: BLACK, accent: "#FFD23F", onAccent: INK, ghost: "ALPHA", ...ON_DARK }, // 6 best trade
  { bg: BLACK, accent: "#E8442E", onAccent: "#FFFFFF", ghost: "REKT", ...ON_DARK }, // 7 worst trade
  { bg: BLACK, accent: "#D9A441", onAccent: INK, ghost: "HODL", ...ON_DARK }, // 8 diamond hands
  { bg: BLACK, accent: "#E07840", onAccent: INK, ghost: "JPEG", ...ON_DARK }, // 9 nfts
  { bg: BLACK, accent: "#FF8A3D", onAccent: INK, ghost: "MULTI", ...ON_DARK }, // 10 chains
  { bg: BLACK, accent: "#FFC531", onAccent: INK, ghost: "EDGE", ...ON_DARK }, // 11 win rate
  { bg: BLACK, accent: GOLD, onAccent: INK, ghost: "ATH", ...ON_DARK }, // 12 peak
  { bg: BLACK, accent: AMBER, onAccent: INK, ghost: "GRADE", ...ON_DARK }, // 13 score
  { bg: BLACK, accent: CORAL, onAccent: "#FFFFFF", ghost: "VIBE", ...ON_DARK }, // 14 persona
  { bg: BLACK, accent: AMBER, onAccent: INK, ghost: "SHARE", ...ON_DARK }, // 15 share
];

/** CSS custom properties for one slide's theme, set on the slide root. */
export function slideVars(t: SlideTheme): CSSProperties {
  return {
    "--ink": t.ink,
    "--ink-85": t.ink85,
    "--ink-80": t.ink80,
    "--ink-70": t.ink70,
    "--ink-60": t.ink60,
    "--ink-50": t.ink50,
    "--accent": t.accent,
    "--on-accent": t.onAccent,
    "--track": t.track,
    "--card": t.card,
  } as CSSProperties;
}

export type ThemeMode = "light" | "dark";

/**
 * Slide themes per UI mode. Dark is the original black duotone.
 * Light keeps every slide's accent but swaps the black backgrounds for
 * warm paper with black ink — the landing's paper feel, inside the story.
 * The amber cover is identical in both modes.
 */
export function getSlideThemes(mode: ThemeMode): SlideTheme[] {
  if (mode === "dark") return SLIDE_THEMES;
  return SLIDE_THEMES.map((t, i) =>
    i === 0
      ? t
      : { ...t, bg: PAPER_HEX, ...ON_LIGHT },
  );
}
