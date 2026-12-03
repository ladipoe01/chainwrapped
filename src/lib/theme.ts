import type { CSSProperties } from "react";

/**
 * The ChainWrapped visual system — black duotone.
 *
 * One flat colour per slide, no gradients. The story is black first:
 * near-black backgrounds (#0A0B0D, git-wrapped's own page black) with a
 * single accent colour per slide and white ink — black + accent is the
 * whole palette, the "double colour" feel. The cover is the one loud
 * exception, exactly like git-wrapped's: acid lime with black ink.
 * Ghost outline words and the film grain stay, tuned for black.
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
/** git-wrapped's page black — the story's base colour. */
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

export const LIME = "#C6F135";
export const INK_HEX = INK;
export const PAPER_HEX = "#F4EFE6";
export const GOLD = "#F0B90B";
export const BLACK_HEX = BLACK;

export const SLIDE_THEMES: SlideTheme[] = [
  { bg: LIME, accent: INK, onAccent: LIME, ghost: "2026", ...ON_LIGHT }, // 0 cover — lime + black, like git-wrapped's cover
  { bg: BLACK, accent: LIME, onAccent: INK, ghost: "TXNS", ...ON_DARK }, // 1 transactions
  { bg: BLACK, accent: "#FF6B4A", onAccent: "#FFFFFF", ghost: "GAS", ...ON_DARK }, // 2 fees
  { bg: BLACK, accent: "#2B44F0", onAccent: "#FFFFFF", ghost: "FLOW", ...ON_DARK }, // 3 volume
  { bg: BLACK, accent: "#FF5C8A", onAccent: "#FFFFFF", ghost: "GRIND", ...ON_DARK }, // 4 most active
  { bg: BLACK, accent: GOLD, onAccent: INK, ghost: "BAGS", ...ON_DARK }, // 5 top tokens
  { bg: BLACK, accent: "#2BD96B", onAccent: INK, ghost: "ALPHA", ...ON_DARK }, // 6 best trade
  { bg: BLACK, accent: "#FF4D2E", onAccent: "#FFFFFF", ghost: "REKT", ...ON_DARK }, // 7 worst trade
  { bg: BLACK, accent: "#A78BFA", onAccent: INK, ghost: "HODL", ...ON_DARK }, // 8 diamond hands
  { bg: BLACK, accent: "#FF7A29", onAccent: INK, ghost: "JPEG", ...ON_DARK }, // 9 nfts
  { bg: BLACK, accent: "#14F195", onAccent: INK, ghost: "MULTI", ...ON_DARK }, // 10 chains
  { bg: BLACK, accent: "#38BDF8", onAccent: INK, ghost: "EDGE", ...ON_DARK }, // 11 win rate
  { bg: BLACK, accent: GOLD, onAccent: INK, ghost: "ATH", ...ON_DARK }, // 12 peak
  { bg: BLACK, accent: LIME, onAccent: INK, ghost: "GRADE", ...ON_DARK }, // 13 score
  { bg: BLACK, accent: "#FF5C8A", onAccent: "#FFFFFF", ghost: "VIBE", ...ON_DARK }, // 14 persona
  { bg: BLACK, accent: LIME, onAccent: INK, ghost: "SHARE", ...ON_DARK }, // 15 share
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
