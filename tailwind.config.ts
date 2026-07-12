import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#000000',
        surface: '#0a0a0a',
        card: '#111111',
        border: '#1a1a1a',
        // Renamed from a leftover "gold" naming (an earlier brand direction)
        // to the actual brand colors — Phase 1 website work. Verified zero
        // live usage before renaming (only reference was in now-deleted dead
        // code); values are unchanged, so nothing visually regresses.
        accent: {
          DEFAULT: '#3B82F6',
          light: '#22D3EE',
          dark: '#A07830',
        },
      },
      fontFamily: {
        syne: ['var(--font-syne)', 'sans-serif'],
        inter: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-dm-mono)', 'monospace'],
      },
      backgroundImage: {
        'accent-gradient': 'linear-gradient(135deg, #3B82F6 0%, #22D3EE 50%, #3B82F6 100%)',
        'accent-radial': 'radial-gradient(ellipse at center, rgba(59,130,246,0.15) 0%, transparent 70%)',
      },
      boxShadow: {
        accent: '0 0 20px rgba(59,130,246,0.3)',
        'accent-lg': '0 0 40px rgba(59,130,246,0.4)',
        'accent-sm': '0 0 10px rgba(59,130,246,0.2)',
      },
      animation: {
        'pulse-accent': 'pulse-accent 2s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
        'marquee': 'marquee 30s linear infinite',
        'fade-in-up': 'fadeInUp 0.6s ease-out forwards',
      },
      keyframes: {
        'pulse-accent': {
          '0%, 100%': { boxShadow: '0 0 20px rgba(59,130,246,0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(59,130,246,0.6)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(30px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
export default config;
