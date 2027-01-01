import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alon Quest",
  description: "Turn a beach video or voice note into a sea-detective adventure that helps communities document marine life and restore the coast.",
  applicationName: "Alon Quest",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Alon Quest",
    description: "Turn a beach video or voice note into a sea-detective adventure.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Alon Quest",
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1f3a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="Alon Quest" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
