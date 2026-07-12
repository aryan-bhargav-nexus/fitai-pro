import { describe, it, expect } from 'vitest'
import { evaluateRecoveryConcern } from '@/lib/signals/rules/recoveryConcern'
import { evaluateHighSoreness } from '@/lib/signals/rules/highSoreness'
import { evaluateLowEnergy } from '@/lib/signals/rules/lowEnergy'
import { evaluateNutritionAdherenceLow } from '@/lib/signals/rules/nutritionAdherence'
import { evaluateWorkoutTooDifficult } from '@/lib/signals/rules/workoutTooDifficult'
import { evaluateWorkoutTooEasy } from '@/lib/signals/rules/workoutTooEasy'
import type { CheckinRow } from '@/lib/signals/rules/checkinStreakRule'
import { normalizeScore } from '@/lib/checkins/normalize'

// Newest-first, matching what the service layer always passes in.
function checkin(id: string, daysAgo: number, raws: { energy?: number; recovery?: number; soreness?: number; workout_difficulty?: number; nutrition_adherence?: number }): CheckinRow {
  const completed_at = new Date(Date.now() - daysAgo * 86400000).toISOString()
  return {
    id,
    completed_at,
    energy_score: raws.energy != null ? normalizeScore(raws.energy, 'higher_better') : undefined,
    recovery_score: raws.recovery != null ? normalizeScore(raws.recovery, 'higher_better') : undefined,
    soreness_score: raws.soreness != null ? normalizeScore(raws.soreness, 'lower_better') : undefined,
    workout_difficulty_raw: raws.workout_difficulty,
    workout_difficulty_score: raws.workout_difficulty != null ? normalizeScore(raws.workout_difficulty, 'target_middle') : undefined,
    nutrition_adherence_score: raws.nutrition_adherence != null ? normalizeScore(raws.nutrition_adherence, 'higher_better') : undefined,
  }
}

describe('evaluateRecoveryConcern', () => {
  it('a single poor check-in never triggers', () => {
    const checkins = [checkin('c1', 0, { recovery: 1 })]
    expect(evaluateRecoveryConcern(checkins).triggered).toBe(false)
  })

  it('2 of 3 poor (raw <= 2) triggers medium', () => {
    const checkins = [checkin('c1', 0, { recovery: 1 }), checkin('c2', 7, { recovery: 2 }), checkin('c3', 14, { recovery: 4 })]
    const result = evaluateRecoveryConcern(checkins)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(result.confidence).toBe(0.70)
    expect(result.evidence).toHaveLength(2)
    expect(result.evidence.every(e => e.sourceType === 'weekly_checkin')).toBe(true)
  })

  it('3 consecutive poor triggers high', () => {
    const checkins = [checkin('c1', 0, { recovery: 1 }), checkin('c2', 7, { recovery: 2 }), checkin('c3', 14, { recovery: 1 })]
    const result = evaluateRecoveryConcern(checkins)
    expect(result.severity).toBe('high')
    expect(result.confidence).toBe(0.90)
    expect(result.evidence).toHaveLength(3)
  })

  it('recovery improving (only 1 of 3 poor) does not trigger', () => {
    const checkins = [checkin('c1', 0, { recovery: 4 }), checkin('c2', 7, { recovery: 5 }), checkin('c3', 14, { recovery: 1 })]
    expect(evaluateRecoveryConcern(checkins).triggered).toBe(false)
  })
})

describe('evaluateHighSoreness', () => {
  it('respects the INVERTED normalization direction — raw 5 (extreme) is what triggers, not raw 1', () => {
    // raw 1 = "None" (best) repeated 3x must NOT trigger high soreness.
    const noneCheckins = [checkin('c1', 0, { soreness: 1 }), checkin('c2', 7, { soreness: 1 }), checkin('c3', 14, { soreness: 1 })]
    expect(evaluateHighSoreness(noneCheckins).triggered).toBe(false)

    // raw 5 = "Extreme" repeated 2x must trigger.
    const extremeCheckins = [checkin('c1', 0, { soreness: 5 }), checkin('c2', 7, { soreness: 4 }), checkin('c3', 14, { soreness: 2 })]
    const result = evaluateHighSoreness(extremeCheckins)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
  })

  it('1 problematic alone does not trigger', () => {
    expect(evaluateHighSoreness([checkin('c1', 0, { soreness: 5 })]).triggered).toBe(false)
  })

  it('3 consecutive extreme triggers high', () => {
    const checkins = [checkin('c1', 0, { soreness: 5 }), checkin('c2', 7, { soreness: 4 }), checkin('c3', 14, { soreness: 5 })]
    expect(evaluateHighSoreness(checkins).severity).toBe('high')
  })

  it('improvement resolves the trigger condition', () => {
    const checkins = [checkin('c1', 0, { soreness: 1 }), checkin('c2', 7, { soreness: 2 }), checkin('c3', 14, { soreness: 5 })]
    expect(evaluateHighSoreness(checkins).triggered).toBe(false)
  })
})

describe('evaluateLowEnergy', () => {
  it('1 low alone does not trigger', () => {
    expect(evaluateLowEnergy([checkin('c1', 0, { energy: 1 })]).triggered).toBe(false)
  })
  it('2 of 3 low triggers medium', () => {
    const checkins = [checkin('c1', 0, { energy: 1 }), checkin('c2', 7, { energy: 2 }), checkin('c3', 14, { energy: 5 })]
    expect(evaluateLowEnergy(checkins).severity).toBe('medium')
  })
  it('3 consecutive low triggers high', () => {
    const checkins = [checkin('c1', 0, { energy: 1 }), checkin('c2', 7, { energy: 1 }), checkin('c3', 14, { energy: 2 })]
    expect(evaluateLowEnergy(checkins).severity).toBe('high')
  })
  it('improvement does not trigger', () => {
    const checkins = [checkin('c1', 0, { energy: 5 }), checkin('c2', 7, { energy: 4 }), checkin('c3', 14, { energy: 1 })]
    expect(evaluateLowEnergy(checkins).triggered).toBe(false)
  })
})

describe('evaluateNutritionAdherenceLow', () => {
  it('1 poor alone does not trigger', () => {
    expect(evaluateNutritionAdherenceLow([checkin('c1', 0, { nutrition_adherence: 1 })]).triggered).toBe(false)
  })
  it('2 of 3 poor triggers medium', () => {
    const checkins = [checkin('c1', 0, { nutrition_adherence: 1 }), checkin('c2', 7, { nutrition_adherence: 2 }), checkin('c3', 14, { nutrition_adherence: 5 })]
    expect(evaluateNutritionAdherenceLow(checkins).severity).toBe('medium')
  })
  it('3 consecutive poor triggers high', () => {
    const checkins = [checkin('c1', 0, { nutrition_adherence: 1 }), checkin('c2', 7, { nutrition_adherence: 2 }), checkin('c3', 14, { nutrition_adherence: 1 })]
    expect(evaluateNutritionAdherenceLow(checkins).severity).toBe('high')
  })
})

describe('evaluateWorkoutTooDifficult', () => {
  it('an isolated hard week does not trigger', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 1 }), checkin('c2', 7, { workout_difficulty: 3 }), checkin('c3', 14, { workout_difficulty: 3 })]
    expect(evaluateWorkoutTooDifficult(checkins).triggered).toBe(false)
  })
  it('repeated raw=1 ("Far Too Difficult") triggers, using RAW not the ambiguous score', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 1 }), checkin('c2', 7, { workout_difficulty: 1 }), checkin('c3', 14, { workout_difficulty: 3 })]
    const result = evaluateWorkoutTooDifficult(checkins)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
  })
  it('3 consecutive raw=1 triggers high', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 1 }), checkin('c2', 7, { workout_difficulty: 1 }), checkin('c3', 14, { workout_difficulty: 1 })]
    expect(evaluateWorkoutTooDifficult(checkins).severity).toBe('high')
  })
  it('raw=5 (too easy) never counts toward "too difficult"', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 5 }), checkin('c2', 7, { workout_difficulty: 5 }), checkin('c3', 14, { workout_difficulty: 5 })]
    expect(evaluateWorkoutTooDifficult(checkins).triggered).toBe(false)
  })
})

describe('evaluateWorkoutTooEasy', () => {
  it('an isolated easy week does not trigger', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 5 }), checkin('c2', 7, { workout_difficulty: 3 }), checkin('c3', 14, { workout_difficulty: 3 })]
    expect(evaluateWorkoutTooEasy(checkins).triggered).toBe(false)
  })
  it('repeated raw=5 triggers', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 5 }), checkin('c2', 7, { workout_difficulty: 5 }), checkin('c3', 14, { workout_difficulty: 3 })]
    expect(evaluateWorkoutTooEasy(checkins).triggered).toBe(true)
  })
  it('is NEVER classified high severity, even with 3 consecutive', () => {
    const checkins = [checkin('c1', 0, { workout_difficulty: 5 }), checkin('c2', 7, { workout_difficulty: 5 }), checkin('c3', 14, { workout_difficulty: 5 })]
    const result = evaluateWorkoutTooEasy(checkins)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(result.severity).not.toBe('high')
  })
})
