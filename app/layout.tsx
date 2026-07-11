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
  "Vytal turns each member's body composition data into personalised workout guidance, nutrition, fitness assessments and 24/7 AI assistance — the AI personalisation platform built for gyms.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Vytal | AI Personalization Platform for Gyms",
    template: "%s | Vytal",
  },
  description: OG_DESCRIPTION,
  applicationName: "Vytal",
  keywords: [
    "AI fitness platform for gyms", "gym software", "gym member onboarding", "AI personalisation for gyms",
    "body composition", "personalised workout plan", "gym nutrition guidance", "fitness assessment",
    "member retention software", "AI fitness assistant", "Vytal", "gym management AI",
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
