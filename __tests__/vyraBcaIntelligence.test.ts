import { describe, it, expect } from 'vitest'
import { summarizeBcaHistory, serializeBcaSummary, type BcaScanInput } from '@/lib/vyra/bcaIntelligence'

function scan(overrides: Partial<BcaScanInput> = {}): BcaScanInput {
  return {
    created_at: '2026-01-01T00:00:00Z', weight_kg: 80, body_fat_percentage: 20, smm_kg: 35,
    bmi: 25, bmr_kcal: 1800, visceral_fat: 8, inbody_score: 75,
    ...overrides,
  }
}

// Phase 3C Part 12 — deterministic BCA comparison. No scan history is ever
// handed to the model for it to subtract; every delta here is pre-computed.
describe('summarizeBcaHistory — Phase 3C Part 12', () => {
  it('no scans at all — hasReading false, no deltas', () => {
    const summary = summarizeBcaHistory([])
    expect(summary.hasReading).toBe(false)
    expect(summary.latest).toBeNull()
    expect(summary.weightChangeKg).toBeNull()
  })

  it('a single scan — hasReading true, but no previous scan to compare (never fabricates a delta)', () => {
    const summary = summarizeBcaHistory([scan()])
    expect(summary.hasReading).toBe(true)
    expect(summary.hasPreviousScan).toBe(false)
    expect(summary.weightChangeKg).toBeNull()
    expect(summary.bodyFatChangePercentagePoints).toBeNull()
    expect(summary.muscleMassChangeKg).toBeNull()
  })

  it('two scans — deterministic deltas, latest minus previous', () => {
    const latest = scan({ created_at: '2026-02-01T00:00:00Z', weight_kg: 78, body_fat_percentage: 18, smm_kg: 36, inbody_score: 80 })
    const previous = scan({ created_at: '2026-01-01T00:00:00Z', weight_kg: 80, body_fat_percentage: 20, smm_kg: 35, inbody_score: 75 })
    const summary = summarizeBcaHistory([latest, previous])
    expect(summary.hasPreviousScan).toBe(true)
    expect(summary.daysBetweenScans).toBe(31)
    expect(summary.weightChangeKg).toBe(-2)
    expect(summary.bodyFatChangePercentagePoints).toBe(-2)
    expect(summary.muscleMassChangeKg).toBe(1)
    expect(summary.scoreChange).toBe(5)
  })

  it('a missing field on either scan makes only that delta null, never a fabricated estimate', () => {
    const latest = scan({ weight_kg: null })
    const previous = scan({ weight_kg: 80 })
    const summary = summarizeBcaHistory([latest, previous])
    expect(summary.weightChangeKg).toBeNull()
    expect(summary.bodyFatChangePercentagePoints).toBe(0) // both present and equal
  })

  it('only ever uses the first 2 entries of the input (the caller\'s job to bound the query, Part 4)', () => {
    const summary = summarizeBcaHistory([scan({ weight_kg: 78 }), scan({ weight_kg: 80 }), scan({ weight_kg: 999 })])
    expect(summary.weightChangeKg).toBe(-2)
  })
})

describe('serializeBcaSummary', () => {
  it('never claims a comparison when there is no previous scan', () => {
    const text = serializeBcaSummary(summarizeBcaHistory([scan()]))
    expect(text).toContain('No previous scan on file')
  })

  it('states the no-BCA-on-file safety line when there is no reading at all', () => {
    const text = serializeBcaSummary(summarizeBcaHistory([]))
    expect(text).toContain('No BCA on file')
    expect(text).toContain('never invent')
  })

  it('renders a real comparison with signed deltas', () => {
    const latest = scan({ created_at: '2026-02-01T00:00:00Z', weight_kg: 78 })
    const previous = scan({ created_at: '2026-01-01T00:00:00Z', weight_kg: 80 })
    const text = serializeBcaSummary(summarizeBcaHistory([latest, previous]))
    expect(text).toContain('-2 kg')
  })
})
