import { describe, it, expect } from 'vitest'
import { determineFollowups, isFollowupExpected, MAX_FOLLOWUPS, type CoreAnswers } from '@/lib/checkins/followupRules'

const NORMAL: CoreAnswers = { energy: 3, recovery: 3, soreness: 2, workout_difficulty: 3, nutrition_adherence: 3 }

describe('determineFollowups', () => {
  it('normal/mid-range answers trigger no follow-ups', () => {
    expect(determineFollowups(NORMAL)).toEqual([])
  })

  it('low energy (1) triggers the low_energy follow-up', () => {
    const followups = determineFollowups({ ...NORMAL, energy: 1 })
    expect(followups.map(f => f.ruleKey)).toEqual(['low_energy'])
  })

  it('energy of 2 (Low, not Very Low) does NOT trigger a follow-up', () => {
    expect(determineFollowups({ ...NORMAL, energy: 2 })).toEqual([])
  })

  it('extreme soreness (5) triggers the high_soreness follow-up', () => {
    const followups = determineFollowups({ ...NORMAL, soreness: 5 })
    expect(followups.map(f => f.ruleKey)).toEqual(['high_soreness'])
  })

  it('workout difficulty of 1 (far too difficult) triggers workout_too_hard', () => {
    expect(determineFollowups({ ...NORMAL, workout_difficulty: 1 }).map(f => f.ruleKey)).toEqual(['workout_too_hard'])
  })

  it('workout difficulty of 5 (too easy) triggers workout_too_easy, not workout_too_hard', () => {
    expect(determineFollowups({ ...NORMAL, workout_difficulty: 5 }).map(f => f.ruleKey)).toEqual(['workout_too_easy'])
  })

  it('very difficult nutrition adherence (1) triggers nutrition_hard', () => {
    expect(determineFollowups({ ...NORMAL, nutrition_adherence: 1 }).map(f => f.ruleKey)).toEqual(['nutrition_hard'])
  })

  it('respects the maximum follow-up limit even when every dimension triggers a rule', () => {
    const roughWeek: CoreAnswers = { energy: 1, recovery: 1, soreness: 5, workout_difficulty: 1, nutrition_adherence: 1 }
    const followups = determineFollowups(roughWeek)
    expect(followups.length).toBe(MAX_FOLLOWUPS)
    expect(followups.length).toBeLessThan(4) // strictly fewer than the number of matched rules (4 here)
  })

  it('priority order is stable and deterministic (energy before recovery before soreness...)', () => {
    const roughWeek: CoreAnswers = { energy: 1, recovery: 1, soreness: 5, workout_difficulty: 1, nutrition_adherence: 1 }
    expect(determineFollowups(roughWeek).map(f => f.ruleKey)).toEqual(['low_energy', 'poor_recovery'])
  })

  it('isFollowupExpected agrees with determineFollowups (used as the server-side integrity check)', () => {
    const answers = { ...NORMAL, energy: 1 }
    expect(isFollowupExpected(answers, 'low_energy')).toBe(true)
    expect(isFollowupExpected(answers, 'high_soreness')).toBe(false)
  })
})
