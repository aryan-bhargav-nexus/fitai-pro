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

export const metadata: Metadata = {
  title: "Vytal — One Scan. Your Entire Plan.",
  description:
    "Vytal turns a single InBody scan into a personalised workout plan, nutrition and a 24/7 AI coach. AI-powered fitness for gyms, academies, trainers and individuals.",
  keywords: ["gym", "fitness", "health", "AI", "workout plan", "nutrition", "InBody", "personal trainer", "AI coach", "Vytal"],
  openGraph: {
    title: "Vytal — One Scan. Your Entire Plan.",
    description: "AI-personalised training, nutrition and a 24/7 coach from a single InBody scan.",
    type: "website",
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
