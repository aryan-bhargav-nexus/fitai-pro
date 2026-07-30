import { describe, it, expect } from 'vitest'
import { resolveExerciseCountRange, hasMovementPatternCollapse } from '@/lib/individual/exerciseCountPolicy'

// Phase 5 (Workout Reliability) Part 4 — before this policy existed, neither
// generator stated a target exercise count at all (the schema only loosely
// bounded 1-12), which is the root cause of generated days settling around a
// generic, sparse ~4 exercises regardless of how much session time or
// training history the member actually has. This is a deliberately bounded
// RANGE, not a single number — see lib/individual/exerciseCountPolicy.ts's
// header comment for why.

describe('resolveExerciseCountRange', () => {
  it('drives the range from session duration when known (Individual)', () => {
    expect(resolveExerciseCountRange({ experience: 'intermediate', sessionDurationMinutes: 30 })).toMatchObject({ min: 3, max: 5 })
    expect(resolveExerciseCountRange({ experience: 'intermediate', sessionDurationMinutes: 60 })).toMatchObject({ min: 5, max: 7 })
    expect(resolveExerciseCountRange({ experience: 'intermediate', sessionDurationMinutes: 90 })).toMatchObject({ min: 7, max: 9 })
  })

  it('longer sessions never get a narrower range than shorter ones', () => {
    const short = resolveExerciseCountRange({ experience: 'intermediate', sessionDurationMinutes: 30 })
    const long = resolveExerciseCountRange({ experience: 'intermediate', sessionDurationMinutes: 90 })
    expect(long.min).toBeGreaterThanOrEqual(short.min)
    expect(long.max).toBeGreaterThanOrEqual(short.max)
  })

  it('falls back to training_experience when no session duration is available (Gym)', () => {
    expect(resolveExerciseCountRange({ experience: 'beginner' })).toMatchObject({ min: 4, max: 6 })
    expect(resolveExerciseCountRange({ experience: 'intermediate' })).toMatchObject({ min: 5, max: 7 })
    expect(resolveExerciseCountRange({ experience: 'advanced' })).toMatchObject({ min: 6, max: 8 })
  })

  it('an unrecognized experience string defaults to the intermediate band, never crashing', () => {
    expect(resolveExerciseCountRange({ experience: 'not a real value' })).toMatchObject({ min: 5, max: 7 })
  })

  it('an "elite" plan_tier raises the ceiling by one, never the floor', () => {
    const standard = resolveExerciseCountRange({ experience: 'intermediate', planTier: 'standard' })
    const elite = resolveExerciseCountRange({ experience: 'intermediate', planTier: 'elite' })
    expect(elite.min).toBe(standard.min)
    expect(elite.max).toBe(standard.max + 1)
  })

  it('always returns a non-degenerate range (min <= max, min > 0)', () => {
    for (const experience of ['beginner', 'intermediate', 'advanced']) {
      const range = resolveExerciseCountRange({ experience })
      expect(range.min).toBeGreaterThan(0)
      expect(range.max).toBeGreaterThanOrEqual(range.min)
    }
  })
})

describe('hasMovementPatternCollapse', () => {
  it('flags 4+ exercises overwhelmingly drawn from one movement pattern', () => {
    // db_bench_press, barbell_bench_press, cable_chest_press, db_chest_fly are all horizontal_push
    expect(hasMovementPatternCollapse(['db_bench_press', 'barbell_bench_press', 'cable_chest_press', 'db_chest_fly'])).toBe(true)
  })

  it('does not flag a balanced 4-exercise day', () => {
    expect(hasMovementPatternCollapse(['back_squat', 'barbell_bench_press', 'barbell_row', 'plank'])).toBe(false)
  })

  it('never flags fewer than 4 exercises regardless of overlap', () => {
    expect(hasMovementPatternCollapse(['db_bench_press', 'barbell_bench_press', 'cable_chest_press'])).toBe(false)
  })

  it('ignores exercise_ids that do not resolve in the catalog rather than crashing', () => {
    expect(hasMovementPatternCollapse(['not_real_1', 'not_real_2', 'not_real_3', 'not_real_4'])).toBe(false)
  })
})
