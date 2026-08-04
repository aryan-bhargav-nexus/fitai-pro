// VYTAL Brand Kit v1.0 — primitive token layer. Raw values only, no semantic
// meaning attached (that's semantic.ts / the CSS custom properties in
// globals.css). Anchors: primary #0E0E10, surface #151618, elevated #1E1F23,
// border #2A2C31, text-high #F5F5F7, text-medium #A1A3AD, accent #3B82F6,
// success #23C55E, warning #F59E0B, danger #EF4444, info #3B82F6.

export const neutral = {
  0: '#0e0e10', // primary
  50: '#121214',
  100: '#151618', // surface
  150: '#191a1d',
  200: '#1e1f23', // elevated
  300: '#2a2c31', // border
  400: '#4a4d54',
  500: '#6b6e76',
  600: '#a1a3ad', // text-medium
  700: '#c4c6cc',
  800: '#e5e6e9',
  900: '#f5f5f7', // text-high
  950: '#fafafb',
  1000: '#ffffff',
} as const

export const blue = {
  400: '#60A5FA',
  500: '#3B82F6', // brand accent (anchor) — single electric-blue accent, no secondary
  600: '#2563EB',
  700: '#1D4ED8',
} as const

export const emerald = {
  400: '#4ADE80',
  500: '#23C55E', // success anchor
  600: '#16A34A',
} as const

export const amber = {
  400: '#FBBF24',
  500: '#F59E0B', // warning anchor
  600: '#D97706',
} as const

export const red = {
  400: '#F87171',
  500: '#EF4444', // danger anchor
  600: '#DC2626',
} as const

// 4px base — matches Tailwind's default spacing scale exactly (spacing.4 =
// 1rem = 16px). Documented here, not reimplemented, so "one spacing scale"
// means literally Tailwind's own p-1/p-2/p-4/... utilities, not a parallel
// system. Consumers writing raw px/rem (arbitrary values like p-[13px])
// are the violation this documents, not the scale itself.
export const spacingBasePx = 4

export const radius = {
  none: '0px',
  sm: '0.375rem', // 6px — chips/badges inner elements
  input: '0.75rem', // 12px — existing Input/Button radius
  card: '1rem', // 16px — existing Card radius
  sheet: '1.5rem', // 24px — existing Sheet/Modal radius
  pill: '9999px',
} as const

export const elevation = {
  1: '0 1px 2px rgba(0,0,0,0.4)',
  2: '0 4px 16px rgba(0,0,0,0.45)',
  3: '0 12px 32px rgba(0,0,0,0.55)',
} as const

export const border = {
  hairline: '1px',
  thick: '2px',
} as const

export const motion = {
  duration: {
    instant: '0.1s',
    fast: '0.15s', // hover/press feedback, toggles
    popover: '0.12s', // tooltips/dropdowns — must never feel laggy
    standard: '0.2s', // tab switches, small content swaps
    slow: '0.3s', // sheet/drawer/modal enter-exit
  },
  easing: {
    standard: 'cubic-bezier(0.4, 0, 0.2, 1)', // ease-in-out equivalent
    decelerate: 'cubic-bezier(0, 0, 0.2, 1)', // entering elements
    accelerate: 'cubic-bezier(0.4, 0, 1, 1)', // exiting elements
  },
  spring: { type: 'spring' as const, damping: 28, stiffness: 300 }, // bottom sheets / drawers
} as const

export const opacity = {
  disabled: 0.4,
  overlay: 0.6, // modal/drawer scrim
  hoverSurface: 0.04, // subtle hover fill on transparent surfaces
  subtleSurface: 0.04,
  subtleBorder: 0.08,
} as const

// z-layer scale — every stacking-context primitive in the library must pick
// one of these, never an ad hoc z-[N]. Ordered so later primitives always
// sit above earlier ones (toast above modal above popover above sticky nav).
export const zLayer = {
  base: 0,
  sticky: 10,
  dropdown: 20,
  popover: 20,
  tooltip: 30,
  drawer: 40,
  modal: 40,
  toast: 50,
} as const
