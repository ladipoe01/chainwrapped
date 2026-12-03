import { Suspense } from "react";
import type { Metadata } from "next";
import Landing from "@/components/Landing";

const SITE_URL = "https://chainwrapped.vercel.app";

type Params = { address?: string; chain?: string };

/**
 * Server wrapper around the landing: per-share-link metadata.
 * A link carrying ?address=… gets THAT wallet's OG card as its preview
 * image, so sharing a Wrapped shows the wallet's score, grade and
 * persona. Without an address the static branded card applies.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Params>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const address = (sp.address ?? "").trim();
  if (!address) return {};
  const chain = (sp.chain ?? "all").trim();
  const og = `${SITE_URL}/og?address=${encodeURIComponent(address)}&chain=${encodeURIComponent(chain)}`;
  return {
    openGraph: {
      images: [{ url: og, width: 1200, height: 630, alt: `ChainWrapped 2026 for ${address}` }],
    },
    twitter: {
      card: "summary_large_image",
      images: [og],
    },
  };
}

async function LandingFromParams({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  return (
    <Landing
      initialAddress={(sp.address ?? "").trim()}
      initialChain={(sp.chain ?? "all").trim()}
    />
  );
}

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<Landing initialAddress="" initialChain="all" />}>
      <LandingFromParams searchParams={searchParams} />
    </Suspense>
  );
}
