import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Vytal OS Phase 0 — these now resolve through the CSS custom
      // properties defined in app/globals.css (dark by default, overridden
      // under [data-theme='light']) instead of flat hex, so every existing
      // call site (bg-background, border-border, text-accent, ...) becomes
      // theme-reactive for free with zero visual change in dark mode.
      colors: {
        background: 'rgb(var(--color-background) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-elevated': 'rgb(var(--color-surface-elevated) / <alpha-value>)',
        card: 'rgb(var(--color-card) / <alpha-value>)',
        border: {
          DEFAULT: 'rgb(var(--color-border) / <alpha-value>)',
          hover: 'rgb(var(--color-border-hover) / <alpha-value>)',
        },
        fg: {
          DEFAULT: 'rgb(var(--color-fg) / <alpha-value>)',
          secondary: 'rgb(var(--color-fg-secondary) / <alpha-value>)',
          muted: 'rgb(var(--color-fg-muted) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          light: 'rgb(var(--color-accent-light) / <alpha-value>)',
        },
        success: 'rgb(var(--color-success) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
      },
      fontFamily: {
        syne: ['var(--font-syne)', 'sans-serif'],
        inter: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-dm-mono)', 'monospace'],
      },
      // Foundation Phase 1 — semantic radius aliases. Values match the
      // existing hand-picked radii already in use (Sheet's rounded-3xl,
      // Card's rounded-2xl, Input/Button's rounded-xl, Chip's rounded-full)
      // so this is purely additive naming, not a value change.
      borderRadius: {
        input: '0.75rem',
        card: '1rem',
        sheet: '1.5rem',
        pill: '9999px',
      },
      // Elevation scale — neutral, shadow-only (no color/glow) surfaces for
      // lifted UI (dropdowns, tooltips, popovers, modals). Kept separate
      // from the existing `accent`/`accent-lg`/`accent-sm` glow shadows,
      // which stay as-is for the marketing site's decorative use. New
      // shared primitives (DropdownMenu, Tooltip) should reach for these,
      // not the accent glows — Objective 5's "reduce unnecessary glow."
      boxShadow: {
        accent: '0 0 20px rgba(59,130,246,0.3)',
        'accent-lg': '0 0 40px rgba(59,130,246,0.4)',
        'accent-sm': '0 0 10px rgba(59,130,246,0.2)',
        'elevation-1': '0 1px 2px rgba(0,0,0,0.4)',
        'elevation-2': '0 4px 16px rgba(0,0,0,0.45)',
        'elevation-3': '0 12px 32px rgba(0,0,0,0.55)',
      },
      // Motion timing scale mirroring lib/motion.ts's MOTION_FAST/STANDARD,
      // exposed as Tailwind utilities (duration-fast, duration-standard) for
      // components that use CSS transitions instead of Framer Motion.
      transitionDuration: {
        fast: '150ms',
        standard: '200ms',
      },
      backgroundImage: {
        // VYTAL Brand Kit v1.0 — "almost no gradients": both now resolve to
        // a flat/radial single accent instead of the old blue->cyan sweep.
        'accent-gradient': 'linear-gradient(135deg, #3B82F6 0%, #3B82F6 100%)',
        'accent-radial': 'radial-gradient(ellipse at center, rgba(59,130,246,0.15) 0%, transparent 70%)',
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
