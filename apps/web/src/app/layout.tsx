import type { Metadata, Viewport } from "next";
import { Onest, Unbounded } from "next/font/google";
import "./globals.css";

const unbounded = Unbounded({ subsets: ["latin", "latin-ext"], weight: ["500", "800"], variable: "--font-display" });
const onest = Onest({ subsets: ["latin", "latin-ext"], weight: ["400", "600", "700"], variable: "--font-text" });

export const metadata: Metadata = { title: "CERMATlove", description: "Trpělivá příprava na přijímačky. Žádnej časovač, žádný tresty.", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#ff2e7e", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={`${unbounded.variable} ${onest.variable}`}>
      <body><main className="shell">{children}</main></body>
    </html>
  );
}
