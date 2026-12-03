import type { Metadata } from "next";
import { Archivo, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider, THEME_SCRIPT } from "@/lib/theme-mode";

/**
 * Display face: Archivo at 900 — the same heavy grotesque git-wrapped.com
 * uses (Archivo variable, weight 900, tight tracking). Headlines, big
 * numbers and kickers all render in this face.
 */
const archivo = Archivo({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
});

/** Mono kickers: JetBrains Mono 600/700, same as git-wrapped. */
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const SITE_URL = "https://chainwrapped.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ChainWrapped — Your Year Onchain",
  description:
    "Paste a wallet, get your year onchain Wrapped style: graded stats, a Wallet Score, a persona and a shareable poster. BSC, Ethereum, Solana and every major EVM chain.",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "ChainWrapped",
    title: "ChainWrapped — Your Year Onchain",
    description:
      "Paste a wallet, get your year onchain Wrapped style: graded stats, a Wallet Score, a persona and a shareable poster. BSC, Ethereum, Solana and every major EVM chain.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "ChainWrapped — Your year onchain, Wrapped.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ChainWrapped — Your Year Onchain",
    description:
      "Paste a wallet, get your year onchain Wrapped style: graded stats, a Wallet Score, a persona and a shareable poster. BSC, Ethereum, Solana and every major EVM chain.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} ${jetbrainsMono.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the saved/system theme before first paint — no flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[#F4EFE6] font-sans text-[#141210] dark:bg-[#0A0B0D] dark:text-white">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
