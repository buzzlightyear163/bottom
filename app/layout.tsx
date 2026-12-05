import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "BOTTOM — Call the bottom. Get paid.",
  description:
    "A weekly BTC bottom prediction market. One free, wallet-signed call per round. Closest call to the weekly low takes the creator fees.",
};

export const viewport: Viewport = {
  themeColor: "#0b0d0f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh bg-ink-950 text-fg antialiased">{children}</body>
    </html>
  );
}
