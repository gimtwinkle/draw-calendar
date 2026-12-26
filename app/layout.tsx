import type { Metadata, Viewport } from "next";
import LangRoot from "./components/LangRoot";
import { THEME_SCRIPT } from "./lib/themes";
import "./globals.css";

export const metadata: Metadata = {
  // for link previews, which need whole addresses
  metadataBase: new URL("https://draw-calendar.whatev.workers.dev"),
  title: "whatev",
  description: "타이핑과 펜슬로 함께 쓰는 한 달 스케줄러 · A monthly planner to type, draw and share",
  appleWebApp: { capable: true, title: "whatev", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    // the home screen icon on iPad and iPhone; has to be named here, since `icons` replaces app/apple-icon.png's own tag
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Small-text lines use inputs under 16px; this stops iOS from zooming in on focus.
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#fdf6f3",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The theme script sets data-theme before React hydrates, hence suppressHydrationWarning.
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {/* outside LangRoot, so it is never taken away: see globals.css */}
        <div className="top-edge" aria-hidden />
        <LangRoot>{children}</LangRoot>
      </body>
    </html>
  );
}
