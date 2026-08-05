import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { GYM_COLORS, type WorkoutVisualContext } from '@/components/workout/palette'

// Phase 4A Step 2 — ONE semantic design-token layer for the logged-in MEMBER
// app (Individual + Gym member — NOT the marketing site; see lib/design/
// tokens.ts for that separate, pre-existing token file, unrelated to this
// one). Generalized from the workout logger's existing
// resolveWorkoutColors(context) pattern rather than replacing it:
// INDIVIDUAL_COLORS/GYM_COLORS remain the single source of truth for the two
// brand palettes (nothing here duplicates a hex value) — this just exposes
// them through semantic names so new shared UI (Button/Card/Chip/Sheet/
// Skeleton) never depends on an arbitrary hex or on which product it's
// rendering for. `resolveWorkoutColors` itself is untouched and stays valid
// for every existing workout-logger call site — this is an additive,
// higher-level API over the same data, not a breaking rename.
export type { WorkoutVisualContext as ThemeContext } from '@/components/workout/palette'

export interface VytalTokens {
  background: string
  surface: string
  /** Slightly lifted surface for a card-on-a-card moment (e.g. a nested row) — no separate elevated color exists per-context yet, so this equals `surface` until a real design need for one appears. */
  surfaceElevated: string
  /** A faint, border-less fill for low-emphasis rows/backgrounds (e.g. an unselected chip). */
  surfaceSubtle: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  border: string
  borderHover: string
  accent: string
  accentSecondary: string
  accentGradient: string
  /** Theme-agnostic status colors — a warning/success/danger should read the
   *  same regardless of which product surface it appears on. */
  success: string
  warning: string
  danger: string
}

const STATUS = {
  success: '#23C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
} as const

export function resolveTokens(context: WorkoutVisualContext = 'individual'): VytalTokens {
  const palette = context === 'gym' ? GYM_COLORS : INDIVIDUAL_COLORS
  return {
    background: palette.bg,
    surface: palette.card,
    surfaceElevated: palette.card,
    surfaceSubtle: 'rgba(255,255,255,0.04)',
    textPrimary: '#FFFFFF',
    textSecondary: palette.textMuted,
    textMuted: palette.textFaint,
    border: palette.cardBorder,
    borderHover: palette.cardBorderHover,
    accent: palette.blue,
    accentSecondary: palette.emerald,
    accentGradient: palette.gradient,
    success: STATUS.success,
    warning: STATUS.warning,
    danger: STATUS.danger,
  }
}
