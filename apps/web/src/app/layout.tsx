import type { Metadata, Viewport } from "next";
// Písma jsou self-hostovaná přes @fontsource: build ani běh nepotřebují síť (next/font/google v CI náhodně padal).
import "@fontsource/unbounded/500.css";
import "@fontsource/unbounded/800.css";
import "@fontsource/onest/400.css";
import "@fontsource/onest/600.css";
import "@fontsource/onest/700.css";
import "./globals.css";

export const metadata: Metadata = { title: "CERMATlove", description: "Trpělivá příprava na přijímačky. Žádnej časovač, žádný tresty.", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#ff2e7e", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body><main className="shell">{children}</main></body>
    </html>
  );
}
