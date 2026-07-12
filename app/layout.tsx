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
// Website Phase 1 repositioning: "AI-Powered Fitness Platform" undersold
// what's actually deployed (deterministic pattern detection + Trainer
// Intelligence, not just plan generation) — see the Phase 1 report's
// "Metadata Changes" for the full before/after.
const OG_DESCRIPTION =
  "Vytal helps gyms understand which members need attention, why, and what trainers should do next — while giving every member a personalised workout, nutrition and AI assistant experience.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Vytal — Member Intelligence for Gyms",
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
    title: "Vytal — Member Intelligence for Gyms",
    description: OG_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Vytal — Member Intelligence for Gyms",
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
