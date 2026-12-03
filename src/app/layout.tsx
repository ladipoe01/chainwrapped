import type { Metadata } from "next";
import { Archivo, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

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

export const metadata: Metadata = {
  title: "ChainWrapped — Your Year Onchain",
  description:
    "Paste a wallet, get your year onchain Wrapped style: graded stats, a Wallet Score, a persona and a shareable poster. BSC, Ethereum and Solana.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${jetbrainsMono.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F4EFE6] font-sans text-[#141210]">{children}</body>
    </html>
  );
}
