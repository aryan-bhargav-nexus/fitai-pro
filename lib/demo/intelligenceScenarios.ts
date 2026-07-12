// Vytal Intelligence demo scenarios — Production Verification & Sales-Demo
// Readiness Sprint.
//
// Pure data + row builders only (no I/O) so this module can be imported
// both by app/api/seed-demo/route.ts (which is not allowed to export
// anything besides HTTP handlers/config — Next.js's generated route types
// reject any other named export) and directly by tests.
//
// Principle: this file only describes AUTHORITATIVE source data (profiles,
// inbody_reports, plans, weekly_checkins, attendance_logs). The seed route
// then runs the real rebuild architecture (rebuildMemberState,
// rebuildMemberSignals) over it — exactly the same functions a genuine
// admin "rebuild" action would call. No signal or evidence row is ever
// fabricated directly here.

import { normalizeScore } from '@/lib/checkins/normalize'
import { CORE_QUESTION_MAP } from '@/lib/checkins/questions'

const DAY_MS = 24 * 60 * 60 * 1000
export function daysAgoIso(n: number): string { return new Date(Date.now() - n * DAY_MS).toISOString() }
export function daysAgoDate(n: number): string { return daysAgoIso(n).slice(0, 10) }

export interface RawAnswers {
  energy: number; recovery: number; soreness: number
  workout_difficulty: number; nutrition_adherence: number
}

export function checkinRow(memberId: string, gymId: string, daysAgo: number, raw: RawAnswers) {
  const at = daysAgoIso(daysAgo)
  return {
    member_id: memberId, gym_id: gymId, started_at: at, completed_at: at,
    energy_raw: raw.energy, energy_score: normalizeScore(raw.energy, CORE_QUESTION_MAP.energy.direction),
    recovery_raw: raw.recovery, recovery_score: normalizeScore(raw.recovery, CORE_QUESTION_MAP.recovery.direction),
    soreness_raw: raw.soreness, soreness_score: normalizeScore(raw.soreness, CORE_QUESTION_MAP.soreness.direction),
    workout_difficulty_raw: raw.workout_difficulty, workout_difficulty_score: normalizeScore(raw.workout_difficulty, CORE_QUESTION_MAP.workout_difficulty.direction),
    nutrition_adherence_raw: raw.nutrition_adherence, nutrition_adherence_score: normalizeScore(raw.nutrition_adherence, CORE_QUESTION_MAP.nutrition_adherence.direction),
  }
}

export function attendanceRow(memberId: string, gymId: string, daysAgo: number) {
  return { member_id: memberId, gym_id: gymId, check_in_at: daysAgoIso(daysAgo), check_in_date: daysAgoDate(daysAgo), method: 'manual' as const, status: 'approved' as const }
}

// Neutral/good filler for the 4 dimensions NOT being targeted by a given
// single-signal scenario — deliberately never poor, never at raw 1 or 5 for
// workout_difficulty, and always below the positive-consistency attendance
// threshold (see each scenario's attendanceDaysAgo) so a single-signal demo
// member never accidentally trips a second, unintended signal.
export const GOOD: RawAnswers = { energy: 4, recovery: 4, soreness: 2, workout_difficulty: 3, nutrition_adherence: 4 }

export interface DemoScenario {
  emailSlug: string
  name: string
  goal: 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness'
  experience: 'beginner' | 'intermediate' | 'advanced'
  checkins: { daysAgo: number; raw: RawAnswers }[]
  attendanceDaysAgo: number[]
  inbodyDaysAgo: number
}

export const INTELLIGENCE_SCENARIOS: DemoScenario[] = [
  { // 1. recovery.concern (2 of 3 poor -> medium)
    emailSlug: 'recovery', name: 'Demo — Recovery Concern', goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, recovery: 1 } },
      { daysAgo: 7, raw: { ...GOOD, recovery: 2 } },
      { daysAgo: 14, raw: { ...GOOD, recovery: 4 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
  { // 2. soreness.high (2 of 3 poor -> medium)
    emailSlug: 'soreness', name: 'Demo — High Soreness', goal: 'strength', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, soreness: 4 } },
      { daysAgo: 7, raw: { ...GOOD, soreness: 2 } },
      { daysAgo: 14, raw: { ...GOOD, soreness: 5 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
  { // 3. energy.low (2 of 3 poor -> medium)
    emailSlug: 'energy', name: 'Demo — Low Energy', goal: 'fitness', experience: 'beginner',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, energy: 1 } },
      { daysAgo: 7, raw: { ...GOOD, energy: 2 } },
      { daysAgo: 14, raw: { ...GOOD, energy: 4 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
  { // 4. workout.too_difficult (2 of 3 raw=1 -> medium)
    emailSlug: 'difficulty', name: 'Demo — Workout Too Difficult', goal: 'strength', experience: 'beginner',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, workout_difficulty: 1 } },
      { daysAgo: 7, raw: { ...GOOD, workout_difficulty: 1 } },
      { daysAgo: 14, raw: { ...GOOD, workout_difficulty: 3 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
  { // 5. nutrition.adherence_low (2 of 3 poor -> medium)
    emailSlug: 'nutrition', name: 'Demo — Low Nutrition Adherence', goal: 'fat_loss', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 1 } },
      { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 2 } },
      { daysAgo: 14, raw: { ...GOOD, nutrition_adherence: 4 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
  { // 6. attendance.inactive — no attendance at all; falls back to plan-generated date (~20 days ago -> high)
    emailSlug: 'inactive', name: 'Demo — Inactive Member', goal: 'fitness', experience: 'beginner',
    checkins: [], attendanceDaysAgo: [], inbodyDaysAgo: 5,
  },
  { // 7. attendance.declining — previous window 4, recent window 2 (>=40% drop, drop>=2 -> medium)
    emailSlug: 'declining', name: 'Demo — Declining Attendance', goal: 'fat_loss', experience: 'intermediate',
    checkins: [], attendanceDaysAgo: [1, 8, 15, 17, 19, 21], inbodyDaysAgo: 5,
  },
  { // 8. bca.reassessment_overdue — 50 days since last BCA (>=45 -> medium, never high)
    emailSlug: 'bca', name: 'Demo — BCA Reassessment Overdue', goal: 'muscle_gain', experience: 'advanced',
    checkins: [], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 50,
  },
  { // 9. consistency.positive — 4 strong check-ins, 7 attendances in 28 days
    emailSlug: 'consistent', name: 'Demo — Positive Consistency', goal: 'fitness', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 5, workout_difficulty: 3 } },
      { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 2 } },
      { daysAgo: 13, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 4 } },
      { daysAgo: 21, raw: { ...GOOD, nutrition_adherence: 5, workout_difficulty: 3 } },
    ],
    attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5,
  },
  { // 10. multi-signal high priority — recovery (high, 3 of 3) + soreness (medium) + energy (medium)
    emailSlug: 'multisignal', name: 'Demo — Multi-Signal Priority', goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { recovery: 1, soreness: 4, energy: 2, workout_difficulty: 3, nutrition_adherence: 4 } },
      { daysAgo: 7, raw: { recovery: 1, soreness: 5, energy: 2, workout_difficulty: 3, nutrition_adherence: 4 } },
      { daysAgo: 14, raw: { recovery: 1, soreness: 3, energy: 4, workout_difficulty: 3, nutrition_adherence: 4 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
  { // 11. healthy / no attention — too few check-ins to trigger any rule in either direction
    emailSlug: 'healthy', name: 'Demo — Healthy, No Attention Needed', goal: 'fitness', experience: 'intermediate',
    checkins: [
      { daysAgo: 3, raw: GOOD },
      { daysAgo: 10, raw: GOOD },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
  },
]
