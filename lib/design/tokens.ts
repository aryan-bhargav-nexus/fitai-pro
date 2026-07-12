// Vytal marketing design tokens — Website Phase 1 foundation.
//
// Codifies the visual system that already exists across the app (dark
// background hierarchy, blue -> cyan gradient, Syne/Inter/DM Mono type)
// into a single typed source new home-story components should import,
// rather than re-deriving hex values inline. Purely additive: nothing here
// changes any existing component's rendered output — see tailwind.config.ts
// for the one true rename (gold -> accent) this phase also made.

export const color = {
  background: {
    page: '#000000',
    section: '#060606',
    surface: '#0a0a0a',
    surfaceElevated: '#111111',
  },
  border: {
    default: '#1a1a1a',
    subtle: 'rgba(255,255,255,0.06)',
    active: 'rgba(59,130,246,0.4)',
    accent: 'rgba(59,130,246,0.25)',
  },
  text: {
    primary: '#ffffff',
    secondary: 'rgba(255,255,255,0.6)',
    muted: 'rgba(255,255,255,0.4)',
    caption: 'rgba(255,255,255,0.3)',
    accent: '#22D3EE',
  },
  brand: {
    blue: '#3B82F6',
    cyan: '#22D3EE',
    gradient: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
  },
} as const

// Exactly 3 radii, deliberately — Part 7's "avoid arbitrary radius
// variation." Maps 1:1 to Tailwind's rounded-2xl/rounded-xl/rounded-full.
export const radius = {
  card: '1rem',
  input: '0.75rem',
  pill: '9999px',
} as const

// Tailwind className fragments, not raw CSS — kept as strings so a section
// component can spread them directly: className={font.h1}.
export const font = {
  display: 'font-syne font-black',
  h1: 'font-syne font-black text-4xl md:text-6xl',
  h2: 'font-syne font-black text-3xl md:text-5xl',
  h3: 'font-syne font-bold text-xl md:text-2xl',
  bodyLarge: 'font-inter text-lg',
  body: 'font-inter text-base',
  small: 'font-inter text-sm',
  caption: 'font-inter text-xs uppercase tracking-widest',
  mono: 'font-mono',
} as const

export const spacing = {
  sectionY: 'py-24 md:py-28',
  contentWidth: 'max-w-6xl mx-auto px-4 sm:px-6',
  narrowWidth: 'max-w-3xl mx-auto px-4 sm:px-6',
} as const

// Website Phase 2 extension: priority-level colors, mirroring the real
// product's PRIORITY_STYLE map in components/gym/IntelligenceFeed.tsx —
// kept here so the hero mockup (and any future marketing recreation of
// Trainer Intelligence) draws from one place rather than re-deriving these
// values per component.
export const priorityColor = {
  urgent: { bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.4)', text: '#f87171' },
  high: { bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)', text: '#f59e0b' },
  medium: { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.3)', text: '#3B82F6' },
  low: { bg: 'rgba(255,255,255,0.05)', border: '#1a1a1a', text: 'rgba(255,255,255,0.5)' },
  positive: { bg: 'rgba(74,222,128,0.1)', border: 'rgba(74,222,128,0.3)', text: '#4ade80' },
} as const

// Website Phase 3.5/4 extension: the one score->color mapping used by every
// check-in-derived visual (Emerging Pattern's bars, the Weekly Check-in
// mock's recovery figures, Phase 4's pattern recap) — centralized here once
// 3 components needed the identical thresholds, rather than left as 3
// near-duplicate local functions.
export function scoreColor(score: number): string {
  if (score <= 25) return '#f87171'
  if (score <= 50) return '#f59e0b'
  return '#4ade80'
}
