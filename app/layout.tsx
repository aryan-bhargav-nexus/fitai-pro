import type { Metadata } from "next";
import { Syne, Inter, DM_Mono } from "next/font/google";
import "./globals.css";
import GoldCursor from "@/components/ui/GoldCursor";
import ToastProvider from "@/components/ui/Toast";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["400", "500", "600", "700", "800"],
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
  title: "FitAI Pro by Nexus Intelligence — AI Gym Member Onboarding",
  description:
    "FitAI Pro by Nexus Intelligence — generate personalised workout plans, nutrition guides and trainer assessments in under 30 seconds. Powered by Gemini AI.",
  keywords: ["gym", "fitness", "AI", "workout plan", "nutrition", "InBody", "personal trainer", "Nexus Intelligence"],
  openGraph: {
    title: "FitAI Pro by Nexus Intelligence",
    description: "AI-powered gym member onboarding in 30 seconds. A Nexus Intelligence product.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${syne.variable} ${inter.variable} ${dmMono.variable}`}>
      <body className="font-inter antialiased bg-background text-white">
        <GoldCursor />
        <ToastProvider />
        {children}
      </body>
    </html>
  );
}
