import type { Metadata } from "next";
import { Space_Grotesk, Inter, DM_Mono } from "next/font/google";
import "./globals.css";
import GoldCursor from "@/components/ui/GoldCursor";
import ToastProvider from "@/components/ui/Toast";

// Space Grotesk is loaded into the existing --font-syne variable so every
// `font-syne` class across the app picks it up with no other changes.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  variable: "--font-dm-mono",
  weight: ["300", "400", "500"],
});

const SITE_URL = "https://getvytal.in";
// Homepage gateway restructure: `/` no longer renders the B2B marketing
// site directly (that moved to `/gyms`, unchanged) — it now renders a
// premium two-path chooser gateway (gyms vs. individuals). These defaults,
// inherited by any route without its own metadata override, were updated
// to describe that gateway rather than gym-specific B2B copy; `/gyms` now
// carries its own explicit override with the previous gym-focused copy.
const OG_DESCRIPTION =
  "One intelligence platform, built for every fitness journey — whether you manage a gym or you're training for yourself.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Vytal — One Intelligence Platform",
    template: "%s | Vytal",
  },
  description: OG_DESCRIPTION,
  applicationName: "Vytal",
  keywords: [
    "member intelligence for gyms", "trainer intelligence software", "gym software", "AI personalisation for gyms",
    "gym member retention software", "body composition", "personalised workout plan", "gym nutrition guidance",
    "fitness assessment", "AI fitness assistant", "Vytal", "gym management AI",
  ],
  authors: [{ name: "Vytal" }],
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Vytal",
    title: "Vytal — One Intelligence Platform",
    description: OG_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Vytal — One Intelligence Platform",
    description: OG_DESCRIPTION,
  },
  // iOS "Add to Home Screen": use the V-logo tile and name the shortcut "Vytal".
  appleWebApp: {
    capable: true,
    title: "Vytal",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable} ${dmMono.variable}`}>
      <body className="font-inter antialiased bg-background text-white">
        <GoldCursor />
        <ToastProvider />
        {children}
      </body>
    </html>
  );
}
