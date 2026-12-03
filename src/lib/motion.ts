/**
 * Shared motion language: one ease-in-out curve everywhere.
 * cubic-bezier(0.65, 0, 0.35, 1) — slow at both ends, fast in the middle.
 * Nothing linear, nothing snapping. This is the Apple/Spotify smoothness.
 */
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

/** Background crossfade duration (ms) — matches the CSS transition. */
export const BG_FADE_MS = 900;

/** Same curve as a CSS timing function, for plain style transitions. */
export const EASE_IN_OUT_CSS = "cubic-bezier(0.65, 0, 0.35, 1)";
