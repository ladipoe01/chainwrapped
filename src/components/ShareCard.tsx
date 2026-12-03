"use client";

import { forwardRef } from "react";
import type { AggregatedStats } from "@/lib/types";
import type { WalletGrade } from "@/lib/grading";
import { shortAddress } from "@/lib/mockData";
import { useTheme } from "@/lib/theme-mode";

interface ShareCardProps {
  stats: AggregatedStats;
  grade: WalletGrade;
}

/**
 * The shareable poster, in the same visual system as the story.
 * Follows the active theme — black duotone in dark mode, warm paper in
 * light mode — with the amber score in both.
 * Styled with INLINE styles + hex/rgba colours only — html-to-image
 * snapshots this node to PNG, and exotic colour functions (oklch/lab)
 * do not survive the export. Keep it that way.
 * Type is Archivo 900, matching the story's heavy display face.
 */
export const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(
  function ShareCard({ stats, grade }, ref) {
    const { mode } = useTheme();
    const dark = mode === "dark";
    const bg = dark ? "#0A0B0D" : "#F4EFE6";
    const ink = dark ? "#FFFFFF" : "#141210";
    const ink85 = dark ? "rgba(255,255,255,0.85)" : "rgba(20,18,16,0.85)";
    const ink70 = dark ? "rgba(255,255,255,0.7)" : "rgba(20,18,16,0.7)";
    const ink50 = dark ? "rgba(255,255,255,0.5)" : "rgba(20,18,16,0.5)";
    const ghost = dark ? "rgba(255,255,255,0.06)" : "rgba(20,18,16,0.07)";
    const cardBg = dark ? "rgba(255,255,255,0.08)" : "rgba(20,18,16,0.08)";
    const topToken = stats.topTokens[0];
    return (
      <div
        ref={ref}
        style={{
          width: 360,
          height: 640,
          borderRadius: 28,
          overflow: "hidden",
          position: "relative",
          background: bg,
          color: ink,
          fontFamily: "'Archivo', 'Inter', system-ui, sans-serif",
          padding: 28,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* ghost 2026 — flat low-opacity white, no stroke (export-safe) */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <span
            style={{
              fontSize: 210,
              fontWeight: 900,
              letterSpacing: "-0.02em",
              lineHeight: 1,
              whiteSpace: "nowrap",
              color: ghost,
              transform: "rotate(-8deg)",
            }}
          >
            2026
          </span>
        </div>

        {/* acid sparkle, bottom-right */}
        <svg
          width="54"
          height="54"
          viewBox="0 0 100 100"
          style={{ position: "absolute", right: 20, bottom: 64, opacity: 0.9 }}
        >
          <path
            d="M50 0 C56 34 66 44 100 50 C66 56 56 66 50 100 C44 66 34 56 0 50 C34 44 44 34 50 0 Z"
            fill="#FFB020"
          />
        </svg>

        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%" }}>
          <div style={{ fontSize: 13, letterSpacing: 3, fontWeight: 700, color: "#FFB020" }}>
            CHAINWRAPPED · 2026
          </div>
          <div style={{ fontSize: 13, marginTop: 6, color: ink70 }}>
            {shortAddress(stats.address)} · {stats.label}
          </div>

          <div style={{ marginTop: 34 }}>
            <div style={{ fontSize: 15, color: ink85 }}>Wallet Score</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 96, fontWeight: 900, lineHeight: 1, color: "#FFB020" }}>
                {grade.score}
              </span>
              <span
                style={{
                  fontSize: 40,
                  fontWeight: 900,
                  background: "#FFB020",
                  color: "#0A0B0D",
                  borderRadius: 14,
                  padding: "2px 12px",
                  lineHeight: 1.2,
                }}
              >
                {grade.letter}
              </span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 10, color: ink }}>
              {grade.persona.name}
            </div>
            <div style={{ fontSize: 14, color: ink85 }}>{grade.persona.tagline}</div>
          </div>

          <div
            style={{
              marginTop: "auto",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
            }}
          >
            {[
              { label: "Transactions", value: stats.txCount.toLocaleString() },
              {
                label: "Volume moved",
                value: `$${Math.round(stats.volumeUsd / 1000)}k`,
              },
              {
                label: "Top token",
                value: topToken ? topToken.symbol : "—",
              },
              { label: "Win rate", value: `${stats.winRate}%` },
              {
                label: "Best trade",
                value: `+${stats.bestTrade.pnlPct}%`,
              },
              { label: "NFTs", value: String(stats.nfts.count) },
            ].map((s) => (
              <div
                key={s.label}
                style={{
                  background: cardBg,
                  borderRadius: 14,
                  padding: "12px 14px",
                }}
              >
                <div style={{ fontSize: 11, color: "rgba(255,176,32,0.85)", letterSpacing: 1 }}>
                  {s.label.toUpperCase()}
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 2, color: ink }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 22, fontSize: 12, color: ink50, textAlign: "center" }}>
            chainwrapped · your year onchain
          </div>
        </div>
      </div>
    );
  },
);
