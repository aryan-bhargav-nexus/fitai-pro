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
const OG_DESCRIPTION =
  "Turn body composition data into personalised workout guidance, nutrition guidance, fitness insights, goal feasibility analysis and 24/7 AI assistance with Vytal — the AI-powered fitness platform for gyms, trainers, academies and individuals.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Vytal | AI-Powered Fitness Platform for Gyms, Trainers & Individuals",
    template: "%s | Vytal",
  },
  description: OG_DESCRIPTION,
  applicationName: "Vytal",
  keywords: [
    "AI fitness platform", "AI fitness assistant", "gym software", "personal trainer software",
    "sports academy software", "body composition", "personalised workout plan", "nutrition guidance",
    "fitness assessment", "goal feasibility", "AI fitness coach", "Vytal", "fitness personalization",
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
    title: "Vytal | AI-Powered Fitness Platform",
    description: OG_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Vytal | AI-Powered Fitness Platform",
    description: OG_DESCRIPTION,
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
