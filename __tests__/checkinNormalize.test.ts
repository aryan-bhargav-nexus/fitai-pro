import { describe, it, expect } from 'vitest'
import { normalizeScore } from '@/lib/checkins/normalize'

describe('normalizeScore', () => {
  it('higher_better: raw 1 -> 0, raw 5 -> 100, linear between', () => {
    expect(normalizeScore(1, 'higher_better')).toBe(0)
    expect(normalizeScore(5, 'higher_better')).toBe(100)
    expect(normalizeScore(3, 'higher_better')).toBe(50)
  })

  it('lower_better (soreness): raw 1 (none) -> 100 (best), raw 5 (extreme) -> 0 (worst)', () => {
    expect(normalizeScore(1, 'lower_better')).toBe(100)
    expect(normalizeScore(5, 'lower_better')).toBe(0)
  })

  it('target_middle (workout difficulty): raw 3 -> 100 (ideal), raw 1 and raw 5 both -> 0 (equally suboptimal)', () => {
    expect(normalizeScore(3, 'target_middle')).toBe(100)
    expect(normalizeScore(1, 'target_middle')).toBe(0)
    expect(normalizeScore(5, 'target_middle')).toBe(0)
    // Symmetric — "too easy" and "too hard" are not silently treated as opposites.
    expect(normalizeScore(2, 'target_middle')).toBe(normalizeScore(4, 'target_middle'))
  })

  it('never produces a value outside 0-100 for any valid raw input', () => {
    for (const direction of ['higher_better', 'lower_better', 'target_middle'] as const) {
      for (let raw = 1; raw <= 5; raw++) {
        const score = normalizeScore(raw, direction)
        expect(score).toBeGreaterThanOrEqual(0)
        expect(score).toBeLessThanOrEqual(100)
      }
    }
  })
})
