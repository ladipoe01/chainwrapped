"use client";

import { forwardRef } from "react";
import type { AggregatedStats } from "@/lib/types";
import type { WalletGrade } from "@/lib/grading";
import { shortAddress } from "@/lib/mockData";

interface ShareCardProps {
  stats: AggregatedStats;
  grade: WalletGrade;
}

/**
 * The shareable poster. Styled with INLINE styles + hex colours only —
 * html-to-image snapshots this node to PNG, and exotic colour functions
 * (oklch/lab) do not survive the export. Keep it that way.
 */
export const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(
  function ShareCard({ stats, grade }, ref) {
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
          background: "linear-gradient(160deg, #7C3AED 0%, #DB2777 48%, #F59E0B 100%)",
          color: "#FFFFFF",
          fontFamily: "'Space Grotesk', 'Inter', system-ui, sans-serif",
          padding: 28,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* soft blobs */}
        <div
          style={{
            position: "absolute",
            width: 260,
            height: 260,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.16)",
            top: -80,
            right: -70,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 200,
            height: 200,
            borderRadius: "50%",
            background: "rgba(0,0,0,0.18)",
            bottom: -60,
            left: -50,
          }}
        />

        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%" }}>
          <div style={{ fontSize: 13, letterSpacing: 3, fontWeight: 700, opacity: 0.85 }}>
            CHAINWRAPPED · 2026
          </div>
          <div style={{ fontSize: 13, marginTop: 6, opacity: 0.75 }}>
            {shortAddress(stats.address)} · {stats.label}
          </div>

          <div style={{ marginTop: 34 }}>
            <div style={{ fontSize: 15, opacity: 0.85 }}>Wallet Score</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 96, fontWeight: 900, lineHeight: 1 }}>
                {grade.score}
              </span>
              <span
                style={{
                  fontSize: 40,
                  fontWeight: 900,
                  background: "#FFFFFF",
                  color: "#7C3AED",
                  borderRadius: 14,
                  padding: "2px 12px",
                  lineHeight: 1.2,
                }}
              >
                {grade.letter}
              </span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, marginTop: 10 }}>
              {grade.persona.name}
            </div>
            <div style={{ fontSize: 14, opacity: 0.85 }}>{grade.persona.tagline}</div>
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
                  background: "rgba(255,255,255,0.14)",
                  borderRadius: 14,
                  padding: "12px 14px",
                }}
              >
                <div style={{ fontSize: 11, opacity: 0.75, letterSpacing: 1 }}>
                  {s.label.toUpperCase()}
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 22, fontSize: 12, opacity: 0.7, textAlign: "center" }}>
            chainwrapped · your year on-chain
          </div>
        </div>
      </div>
    );
  },
);
