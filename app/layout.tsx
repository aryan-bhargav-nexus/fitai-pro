import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Inter, DM_Mono } from "next/font/google";
import "./globals.css";
import ToastProvider from "@/components/ui/Toast";
import { ThemeProvider } from "@/lib/design/ThemeProvider";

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
// Homepage brand reposition: `/` introduces Vytal as one intelligence
// platform, not software for gyms — no gym/member/trainer-specific language
// here at all, that's one decision deeper at `/gyms`. These defaults are
// inherited by any route without its own metadata override; `/gyms` carries
// its own explicit gym-focused override, `/individual` its own separately.
const OG_DESCRIPTION =
  "Vytal transforms assessments, recovery, nutrition, attendance and progress into continuous intelligence that helps people make better decisions.";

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
    "personal trainer software", "software for personal trainers", "AI fitness coach app",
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
  // Phase 5 Part 9 — a real Web App Manifest so Chrome/Android can offer a
  // native install prompt where its other installability criteria are met.
  // No service worker is registered alongside it (deliberately, see Phase 5
  // report Section 12) — the walkthrough's manual instructions remain the
  // guaranteed path on every platform regardless.
  manifest: "/manifest.json",
};

// `viewport-fit=cover` lets content draw under notches/home-indicator areas
// so `env(safe-area-inset-*)` below resolves to real values instead of 0 —
// needed for fixed bottom nav/buttons to clear the home indicator correctly.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" className={`${spaceGrotesk.variable} ${inter.variable} ${dmMono.variable}`}>
      <body className="font-inter antialiased bg-background text-fg">
        <ThemeProvider>
          <ToastProvider />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
