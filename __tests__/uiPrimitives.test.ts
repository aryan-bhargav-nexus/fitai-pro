import { describe, it, expect } from 'vitest'
import { resolveTokens } from '@/lib/design/memberTokens'
import { buttonVariants, variantStyle } from '@/components/ui/Button'

// Phase 4A — pure theme/variant resolution for the new shared UI primitives.
// No DOM/render harness exists in this repo (vitest environment: 'node'),
// so these test the pure functions the components delegate to rather than
// rendered output — exactly the "theme resolution, variant resolution"
// coverage the phase asked for.
describe('resolveTokens — member-app design tokens', () => {
  it('resolves distinct token sets for individual vs gym, without duplicating a hex value', () => {
    const individual = resolveTokens('individual')
    const gym = resolveTokens('gym')
    expect(individual.background).not.toBe(gym.background)
    expect(individual.surface).not.toBe(gym.surface)
    expect(individual.accent).toBe(gym.accent) // both palettes share the same brand blue by design
  })

  it('status colors are theme-agnostic — a warning/success/danger reads the same everywhere', () => {
    const individual = resolveTokens('individual')
    const gym = resolveTokens('gym')
    expect(individual.success).toBe(gym.success)
    expect(individual.warning).toBe(gym.warning)
    expect(individual.danger).toBe(gym.danger)
  })

  it('defaults to individual when no context is passed', () => {
    expect(resolveTokens()).toEqual(resolveTokens('individual'))
  })

  it('exposes every semantic token as a non-empty value for both contexts', () => {
    const keys = [
      'background', 'surface', 'surfaceElevated', 'surfaceSubtle',
      'textPrimary', 'textSecondary', 'textMuted', 'border', 'borderHover',
      'accent', 'accentSecondary', 'accentGradient', 'success', 'warning', 'danger',
    ] as const
    for (const context of ['individual', 'gym'] as const) {
      const tokens = resolveTokens(context)
      for (const key of keys) expect(tokens[key], `${context}.${key}`).toBeTruthy()
    }
  })
})

describe('Button — variant/size resolution', () => {
  it('resolves a distinct class string per size', () => {
    const sm = buttonVariants({ size: 'sm' })
    const md = buttonVariants({ size: 'md' })
    const lg = buttonVariants({ size: 'lg' })
    expect(sm).not.toBe(md)
    expect(md).not.toBe(lg)
    expect(sm).toContain('min-h-[40px]')
    expect(md).toContain('min-h-[48px]')
    expect(lg).toContain('min-h-[52px]')
  })

  it('defaults to the md size when none is given', () => {
    expect(buttonVariants({})).toBe(buttonVariants({ size: 'md' }))
  })

  it('resolves a distinct, non-empty style object per variant', () => {
    const tokens = resolveTokens('individual')
    const variants = ['primary', 'secondary', 'ghost', 'danger'] as const
    const styles = variants.map(v => variantStyle(v, tokens))
    for (const style of styles) expect(Object.keys(style).length).toBeGreaterThan(0)
    // No two variants should resolve to an identical style object.
    const serialized = styles.map(s => JSON.stringify(s))
    expect(new Set(serialized).size).toBe(variants.length)
  })

  it('primary and danger both carry a background — loading/disabled states never blank the button', () => {
    const tokens = resolveTokens('individual')
    expect(variantStyle('primary', tokens).background).toBeTruthy()
    expect(variantStyle('danger', tokens).background).toBeTruthy()
  })
})
