// Vytal OS Phase 0 — primitive token layer. Raw values only, no semantic
// meaning attached (that's semantic.ts / the CSS custom properties in
// globals.css). Existing brand hex values (accent blue #3B82F6, accent
// cyan #22D3EE, status colors) are the anchors for every ramp below —
// nothing here invents a new brand color, it only extends each anchor into
// a full scale so semantic tokens have shades to resolve to.

export const neutral = {
  0: '#000000',
  50: '#0a0a0a',
  100: '#111111',
  150: '#161616',
  200: '#1a1a1a',
  300: '#2a2a2a',
  400: '#4a4a4a',
  500: '#6b6b6b',
  600: '#9ca3af',
  700: '#c4c4c4',
  800: '#e5e5e5',
  900: '#f5f5f5',
  950: '#fafafa',
  1000: '#ffffff',
} as const

export const blue = {
  400: '#60A5FA',
  500: '#3B82F6', // brand accent (anchor)
  600: '#2563EB',
  700: '#1D4ED8',
} as const

export const cyan = {
  400: '#22D3EE', // brand accent secondary (anchor)
  500: '#06B6D4',
  600: '#0891B2',
} as const

export const emerald = {
  400: '#4ADE80',
  500: '#10B981', // success anchor
  600: '#059669',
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
