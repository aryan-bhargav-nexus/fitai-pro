import { describe, it, expect } from 'vitest'
import { resolveWorkoutColors, GYM_COLORS } from '@/components/workout/palette'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Regression guard for the exact bug class this session's UX audit found in
// components/member/ProgressTab.tsx: a shared component hardcoding one
// product's palette regardless of which context actually rendered it. Any
// shared component resolving colors via resolveWorkoutColors(context) is
// protected by this — if the two palettes ever accidentally converge (e.g.
// someone "simplifies" GYM_COLORS to just re-export INDIVIDUAL_COLORS), a
// context prop stops doing anything and this test catches it.
describe('resolveWorkoutColors — shared Individual/Gym palette resolution', () => {
  it('resolves distinct palettes for individual vs gym', () => {
    const individual = resolveWorkoutColors('individual')
    const gym = resolveWorkoutColors('gym')
    expect(individual).toEqual(INDIVIDUAL_COLORS)
    expect(gym).toEqual(GYM_COLORS)
    expect(individual.bg).not.toBe(gym.bg)
    expect(individual.card).not.toBe(gym.card)
  })

  it('every resolved palette exposes the same shape (no missing keys per context)', () => {
    const keys = ['bg', 'card', 'cardBorder', 'cardBorderHover', 'blue', 'emerald', 'gradient', 'textMuted', 'textFaint'] as const
    for (const context of ['individual', 'gym'] as const) {
      const colors = resolveWorkoutColors(context)
      for (const key of keys) expect(colors[key]).toBeTruthy()
    }
  })
})
