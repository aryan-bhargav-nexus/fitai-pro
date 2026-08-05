import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { GYM_COLORS } from '@/components/workout/palette'
import { TRAINER_COLORS } from '@/components/trainers/palette'
import { color as marketingColor } from '@/lib/design/tokens'
import type { VytalTokens } from '@/lib/design/memberTokens'

// Foundation Phase 1 — the one entry point covering every product surface
// (Individual, Gym member, Trainer marketing, and the plain marketing site),
// not just the two lib/design/memberTokens.ts already handled. Additive:
// resolveTokens(context) in memberTokens.ts is untouched and remains the
// right call for existing Individual/Gym member-app call sites (its
// `context` type only ever meant those two). This is for new shared UI that
// needs to render correctly across all four surfaces, e.g. a DropdownMenu
// used on both a member-app screen and a Trainer marketing page.
export type BrandContext = 'individual' | 'gym' | 'trainer' | 'marketing'

const STATUS = {
  success: '#23C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
} as const

export function resolveBrandTokens(context: BrandContext): VytalTokens {
  switch (context) {
    case 'gym':
      return {
        background: GYM_COLORS.bg,
        surface: GYM_COLORS.card,
        surfaceElevated: GYM_COLORS.card,
        surfaceSubtle: 'rgba(255,255,255,0.04)',
        textPrimary: '#FFFFFF',
        textSecondary: GYM_COLORS.textMuted,
        textMuted: GYM_COLORS.textFaint,
        border: GYM_COLORS.cardBorder,
        borderHover: GYM_COLORS.cardBorderHover,
        accent: GYM_COLORS.blue,
        accentSecondary: GYM_COLORS.emerald,
        accentGradient: GYM_COLORS.gradient,
        success: STATUS.success,
        warning: STATUS.warning,
        danger: STATUS.danger,
      }
    case 'trainer':
      return {
        background: TRAINER_COLORS.bg,
        surface: TRAINER_COLORS.card,
        surfaceElevated: TRAINER_COLORS.card,
        surfaceSubtle: 'rgba(255,255,255,0.04)',
        textPrimary: '#FFFFFF',
        textSecondary: TRAINER_COLORS.textMuted,
        textMuted: TRAINER_COLORS.textFaint,
        border: TRAINER_COLORS.cardBorder,
        borderHover: TRAINER_COLORS.accentSoft,
        accent: TRAINER_COLORS.accent,
        accentSecondary: TRAINER_COLORS.accent,
        accentGradient: TRAINER_COLORS.gradient,
        success: STATUS.success,
        warning: STATUS.warning,
        danger: STATUS.danger,
      }
    case 'marketing':
      return {
        background: marketingColor.background.page,
        surface: marketingColor.background.surface,
        surfaceElevated: marketingColor.background.surfaceElevated,
        surfaceSubtle: 'rgba(255,255,255,0.04)',
        textPrimary: marketingColor.text.primary,
        textSecondary: marketingColor.text.secondary,
        textMuted: marketingColor.text.muted,
        border: marketingColor.border.default,
        borderHover: marketingColor.border.active,
        accent: marketingColor.brand.blue,
        accentSecondary: marketingColor.brand.cyan,
        accentGradient: marketingColor.brand.gradient,
        success: STATUS.success,
        warning: STATUS.warning,
        danger: STATUS.danger,
      }
    case 'individual':
    default:
      return {
        background: INDIVIDUAL_COLORS.bg,
        surface: INDIVIDUAL_COLORS.card,
        surfaceElevated: INDIVIDUAL_COLORS.card,
        surfaceSubtle: 'rgba(255,255,255,0.04)',
        textPrimary: '#FFFFFF',
        textSecondary: INDIVIDUAL_COLORS.textMuted,
        textMuted: INDIVIDUAL_COLORS.textFaint,
        border: INDIVIDUAL_COLORS.cardBorder,
        borderHover: INDIVIDUAL_COLORS.cardBorderHover,
        accent: INDIVIDUAL_COLORS.blue,
        accentSecondary: INDIVIDUAL_COLORS.emerald,
        accentGradient: INDIVIDUAL_COLORS.gradient,
        success: STATUS.success,
        warning: STATUS.warning,
        danger: STATUS.danger,
      }
  }
}
