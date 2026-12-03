import { aggregate } from "@/lib/adapters";
import { gradeWallet } from "@/lib/grading";
import { detectAddressKind, getWalletYear } from "@/lib/realStats";
import type { ChainFilter, ChainId } from "@/lib/types";

export const maxDuration = 60;

const AMBER = "#FFB020";
const BLACK = "#0A0B0D";
const CREAM = "#F4EFE6";

/** The logo mark, drawn with divs (satori has no SVG <mask> support):
 * two interlocked rings — amber over cream — on a black tile. */
function LogoMark({ size = 72 }: { size?: number }) {
  const ring = size * 0.42;
  const border = Math.max(4, Math.round(size * 0.09));
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.22,
        background: "#141210",
        position: "relative",
        display: "flex",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: size * 0.14,
          top: (size - ring) / 2,
          width: ring,
          height: ring,
          borderRadius: "50%",
          border: `${border}px solid ${AMBER}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: size * 0.14,
          top: (size - ring) / 2,
          width: ring,
          height: ring,
          borderRadius: "50%",
          border: `${border}px solid ${CREAM}`,
        }}
      />
      {/* gap block: fakes the interlock where amber passes over cream */}
      <div
        style={{
          position: "absolute",
          left: size * 0.44,
          top: size * 0.16,
          width: size * 0.12,
          height: size * 0.12,
          background: "#141210",
          borderRadius: 2,
        }}
      />
    </div>
  );
}

function shortAddr(a: string): string {
  return a.length <= 13 ? a : `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/** Archivo 900 as TTF from Google Fonts (old UA → truetype, which
 * satori can parse; woff2 fails its parser). Falls back to no custom
 * font when the fetch or the magic bytes don't check out — the route
 * then renders with @vercel/og's bundled default font. */
let fontCache: ArrayBuffer | null = null;
async function loadArchivo(): Promise<ArrayBuffer | null> {
  if (fontCache) return fontCache;
  try {
    const css = await fetch(
      "https://fonts.googleapis.com/css2?family=Archivo:wght@900&display=swap",
      { headers: { "User-Agent": "Mozilla/4.0 (compatible; MSIE 8.0; Windows NT 6.1)" } },
    ).then((r) => r.text());
    const url = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!url) return null;
    const buf = await fetch(url).then((r) => r.arrayBuffer());
    const head = new Uint8Array(buf.slice(0, 4));
    const isTtf = head[0] === 0 && head[1] === 1 && head[2] === 0 && head[3] === 0;
    const isOtf = head[0] === 0x4f && head[1] === 0x54 && head[2] === 0x54 && head[3] === 0x4f;
    if (!isTtf && !isOtf) return null;
    fontCache = buf;
    return fontCache;
  } catch {
    return null;
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.08)",
        borderRadius: 16,
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        flex: 1,
      }}
    >
      <div style={{ fontSize: 13, letterSpacing: 2, color: AMBER, fontWeight: 700 }}>
        {label}
      </div>
      <div style={{ fontSize: 30, fontWeight: 900, color: "#FFFFFF" }}>{value}</div>
    </div>
  );
}

const baseStyle = {
  width: "100%",
  height: "100%",
  background: BLACK,
  color: "#FFFFFF",
  fontFamily: "'Archivo', 'Inter', system-ui, sans-serif",
  display: "flex",
  flexDirection: "column",
  padding: 56,
  position: "relative",
} as const;

function GenericCard() {
  return (
    <div style={baseStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <LogoMark size={76} />
        <div style={{ fontSize: 22, letterSpacing: 5, color: AMBER, fontWeight: 700 }}>
          CHAINWRAPPED · 2026
        </div>
      </div>
      <div
        style={{
          marginTop: "auto",
          display: "flex",
          flexDirection: "column",
          fontSize: 118,
          fontWeight: 900,
          lineHeight: 0.95,
          letterSpacing: "-0.04em",
        }}
      >
        <div>Your year,</div>
        <div>Wrapped.</div>
      </div>
      <div style={{ marginTop: 24, fontSize: 28, color: "rgba(255,255,255,0.75)" }}>
        Swaps, mints, chains. Your wallet&apos;s year as a story — graded.
      </div>
      <div style={{ marginTop: 32, display: "flex", gap: 12 }}>
        {["BSC", "ETHEREUM", "SOLANA"].map((c) => (
          <div
            key={c}
            style={{
              border: `2px solid ${AMBER}`,
              color: AMBER,
              borderRadius: 999,
              padding: "8px 18px",
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            {c}
          </div>
        ))}
        <div
          style={{
            marginLeft: "auto",
            fontSize: 18,
            color: "rgba(255,255,255,0.5)",
            alignSelf: "center",
          }}
        >
          chainwrapped.vercel.app
        </div>
      </div>
    </div>
  );
}

function FallbackCard() {
  return (
    <div style={baseStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <LogoMark size={76} />
        <div style={{ fontSize: 22, letterSpacing: 5, color: AMBER, fontWeight: 700 }}>
          CHAINWRAPPED · 2026
        </div>
      </div>
      <div style={{ marginTop: "auto", fontSize: 72, fontWeight: 900, lineHeight: 1 }}>
        Couldn&apos;t read this wallet yet.
      </div>
      <div style={{ marginTop: 20, fontSize: 26, color: "rgba(255,255,255,0.75)" }}>
        Paste the address at chainwrapped.vercel.app and try again.
      </div>
    </div>
  );
}

async function WalletCard(address: string, chainParam: string) {
  try {
    const year = await getWalletYear(address);
    const filter: ChainFilter =
      chainParam === "all" || chainParam === "bsc" || chainParam === "ethereum" || chainParam === "solana"
        ? chainParam
        : "all";
    const wanted: ChainId[] =
      filter === "all" ? ["bsc", "ethereum", "solana"] : [filter];
    const stats = aggregate(
      { year: 2026, address, chains: [] },
      year.chains.filter((c) => wanted.includes(c.chain)),
    );
    const grade = gradeWallet(stats);
    const label = filter === "all" ? "ALL CHAINS" : filter.toUpperCase();
    return (
      <div style={baseStyle}>
        <div
          style={{
            position: "absolute",
            right: -20,
            bottom: -90,
            fontSize: 300,
            fontWeight: 900,
            color: "rgba(255,255,255,0.05)",
            lineHeight: 1,
          }}
        >
          2026
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <LogoMark size={64} />
          <div style={{ fontSize: 20, letterSpacing: 4, color: AMBER, fontWeight: 700 }}>
            {`CHAINWRAPPED · 2026 · ${label}`}
          </div>
          <div style={{ marginLeft: "auto", fontSize: 20, color: "rgba(255,255,255,0.6)" }}>
            {shortAddr(address)}
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 36, gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ fontSize: 22, color: "rgba(255,255,255,0.8)" }}>Wallet Score</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
              <span style={{ fontSize: 150, fontWeight: 900, lineHeight: 1, color: AMBER }}>
                {grade.score}
              </span>
              <span
                style={{
                  fontSize: 52,
                  fontWeight: 900,
                  background: AMBER,
                  color: BLACK,
                  borderRadius: 16,
                  padding: "4px 16px",
                }}
              >
                {grade.letter}
              </span>
            </div>
            <div style={{ fontSize: 40, fontWeight: 900, marginTop: 12 }}>{grade.persona.name}</div>
            <div style={{ fontSize: 22, color: "rgba(255,255,255,0.8)", marginTop: 4 }}>
              {grade.persona.tagline}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: "auto" }}>
          <Stat label="TRANSACTIONS" value={stats.txCount.toLocaleString()} />
          <Stat label="VOLUME MOVED" value={`$${Math.round(stats.volumeUsd / 1000)}k`} />
          <Stat label="WIN RATE" value={`${stats.winRate}%`} />
          <Stat label="NFTS" value={String(stats.nfts.count)} />
        </div>
      </div>
    );
  } catch {
    return <FallbackCard />;
  }
}

/**
 * GET /og?address=0x...&chain=bsc — a wallet's Wrapped card (1200×630).
 * No address → the generic branded ChainWrapped card (also used as the
 * static og.png). Stats are server-cached, so repeat shares are cheap.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const address = (searchParams.get("address") ?? "").trim();
  const chainParam = (searchParams.get("chain") ?? "all").trim();
  const font = await loadArchivo();
  // Only pass fonts when one actually loaded: an empty fonts array
  // makes satori fail with "No fonts are loaded".
  const fontOpts = font
    ? { fonts: [{ name: "Archivo", data: font, weight: 900 as const, style: "normal" as const }] }
    : {};

  const card =
    !address || !detectAddressKind(address)
      ? GenericCard()
      : await WalletCard(address, chainParam);

  const { ImageResponse } = await import("next/og");
  return new ImageResponse(card, { width: 1200, height: 630, ...fontOpts });
}
