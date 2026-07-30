import { describe, it, expect } from 'vitest'
import { sanitizeInBodyMetrics } from '@/lib/services/bcaExtraction'

// Session 2 production-readiness audit (P1) — lib/gemini.ts's InBody vision
// extraction had no sanity bounds at all; a hallucinated/garbled reading
// would be stored and fed straight into a real member's plan generation as
// ground truth. This tests the pure sanitizer in isolation.

describe('sanitizeInBodyMetrics', () => {
  it('passes through plausible values unchanged', () => {
    const result = sanitizeInBodyMetrics({
      weight_kg: 78.5, smm_kg: 34.2, body_fat_percentage: 18.4,
      bmi: 24.1, bmr_kcal: 1720, visceral_fat: 8, inbody_score: 82,
    })
    expect(result).toEqual({
      weight_kg: 78.5, smm_kg: 34.2, body_fat_percentage: 18.4,
      bmi: 24.1, bmr_kcal: 1720, visceral_fat: 8, inbody_score: 82,
    })
  })

  it('nulls out an implausibly high hallucinated value rather than storing it', () => {
    const result = sanitizeInBodyMetrics({ weight_kg: 9999, inbody_score: 500, body_fat_percentage: 500 })
    expect(result.weight_kg).toBeNull()
    expect(result.inbody_score).toBeNull()
    expect(result.body_fat_percentage).toBeNull()
  })

  it('nulls out an implausibly low/negative value', () => {
    const result = sanitizeInBodyMetrics({ weight_kg: -5, bmi: 0.1 })
    expect(result.weight_kg).toBeNull()
    expect(result.bmi).toBeNull()
  })

  it('never clamps to the boundary — an out-of-range value becomes null, not a fabricated boundary number', () => {
    const result = sanitizeInBodyMetrics({ inbody_score: 150 })
    expect(result.inbody_score).toBeNull() // NOT 100
  })

  it('leaves an already-null value as null (a metric genuinely absent from the report)', () => {
    const result = sanitizeInBodyMetrics({ visceral_fat: null })
    expect(result.visceral_fat).toBeNull()
  })

  it('accepts boundary-edge plausible values', () => {
    const result = sanitizeInBodyMetrics({ inbody_score: 0, bmi: 70, weight_kg: 25 })
    expect(result.inbody_score).toBe(0)
    expect(result.bmi).toBe(70)
    expect(result.weight_kg).toBe(25)
  })

  it('passes through a key with no known bounds unchanged (defensive, not over-restrictive)', () => {
    const result = sanitizeInBodyMetrics({ some_future_metric: 12345 })
    expect(result.some_future_metric).toBe(12345)
  })
})
