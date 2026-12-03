import { NextResponse } from "next/server";
import { detectAddressKind, getWalletYear } from "@/lib/realStats";

export const maxDuration = 60;

/**
 * GET /api/stats?address=0x... — one wallet's 2026, per chain.
 * Response: { year, address, kind, chains: ChainStats[], sources, notes }
 * sources[chain] is "real" | "sample" | "zero" — the UI labels sample
 * chains so mock data is never silently presented as real.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const address = (searchParams.get("address") ?? "").trim();
  if (!address) {
    return NextResponse.json({ error: "address query param is required" }, { status: 400 });
  }
  const kind = detectAddressKind(address);
  if (!kind) {
    return NextResponse.json(
      { error: "not a valid EVM (0x + 40 hex) or Solana (base58, 32–44 chars) address" },
      { status: 400 },
    );
  }
  try {
    const result = await getWalletYear(address);
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "stats fetch failed" },
      { status: 502 },
    );
  }
}
