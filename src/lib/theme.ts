import type { CSSProperties } from "react";

/**
 * The ChainWrapped visual system.
 *
 * One flat colour per slide — no gradients. Each slide pairs its background
 * with the ink that reads on it (near-black on light colours, white on dark
 * ones) and a single accent colour that the kicker, bars and details pick up.
 * The family is warm and editorial (paper, ink, acid lime, BNB gold,
 * electric blue, hot pink) so the story feels like one designed object,
 * not sixteen random gradients.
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

export const SLIDE_THEMES: SlideTheme[] = [
  { bg: LIME, accent: "#2B44F0", onAccent: "#FFFFFF", ghost: "2026", ...ON_LIGHT }, // 0 cover
  { bg: "#141210", accent: LIME, onAccent: INK, ghost: "TXNS", ...ON_DARK }, // 1 transactions
  { bg: PAPER_HEX, accent: "#FF6B4A", onAccent: "#FFFFFF", ghost: "GAS", ...ON_LIGHT }, // 2 fees
  { bg: "#2B44F0", accent: LIME, onAccent: INK, ghost: "FLOW", ...ON_DARK }, // 3 volume
  { bg: "#FF5C8A", accent: "#FFFFFF", onAccent: INK, ghost: "GRIND", ...ON_LIGHT }, // 4 most active
  { bg: "#4A2FD6", accent: GOLD, onAccent: INK, ghost: "BAGS", ...ON_DARK }, // 5 top tokens
  { bg: "#0E9F6E", accent: LIME, onAccent: INK, ghost: "ALPHA", ...ON_DARK }, // 6 best trade
  { bg: "#D92B2B", accent: "#FFE3D3", onAccent: INK, ghost: "REKT", ...ON_DARK }, // 7 worst trade
  { bg: "#6D28D9", accent: GOLD, onAccent: INK, ghost: "HODL", ...ON_DARK }, // 8 diamond hands
  { bg: "#FF7A29", accent: INK, onAccent: "#FFFFFF", ghost: "JPEG", ...ON_LIGHT }, // 9 nfts
  { bg: PAPER_HEX, accent: "#2B44F0", onAccent: "#FFFFFF", ghost: "MULTI", ...ON_LIGHT }, // 10 chains
  { bg: "#0F766E", accent: "#14F195", onAccent: INK, ghost: "EDGE", ...ON_DARK }, // 11 win rate
  { bg: GOLD, accent: INK, onAccent: "#FFFFFF", ghost: "ATH", ...ON_LIGHT }, // 12 peak
  { bg: "#141210", accent: LIME, onAccent: INK, ghost: "GRADE", ...ON_DARK }, // 13 score
  { bg: "#FF4D2E", accent: "#FFE9D6", onAccent: INK, ghost: "VIBE", ...ON_DARK }, // 14 persona
  { bg: "#171412", accent: LIME, onAccent: INK, ghost: "SHARE", ...ON_DARK }, // 15 share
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
