// Strategic Advisor Demo environment — a second, fully isolated synthetic
// gym (own owner, own trainers, own 30 members) layered on top of the
// existing seed-demo infrastructure. Reuses the same DemoScenario shape and
// row builders as lib/demo/intelligenceScenarios.ts; the checkin/attendance
// patterns for the 8 "high attention" and "bca overdue"/"positive
// consistency"/"healthy" members are deliberately identical in shape to the
// already-proven scenarios in that file (only names/goals/gender/age
// differ), so they are known to drive the real evaluators to the intended
// severity. The remaining "medium" and a few "positive" flavors are new,
// genuinely-varied data — the real pipeline decides what they produce; nothing
// here writes a signal or feed row directly.
//
// Everything is namespaced under the `advisor-demo.*@vytal.app` email
// convention and a gym name that says "Synthetic" outright, so this
// environment can never be mistaken for a real customer record.

import { GOOD, type RawAnswers, type DemoScenario } from './intelligenceScenarios'

export const ADVISOR_GYM_NAME = 'Vytal Strategic Advisor Demo Gym (Synthetic)'
export const ADVISOR_OWNER = { emailSlug: 'owner', name: 'Simone Whitaker' }
export const ADVISOR_TRAINERS = [
  { emailSlug: 'trainer1', name: 'Alicia Moreno' },
  { emailSlug: 'trainer2', name: 'James Whitfield' },
  { emailSlug: 'trainer3', name: 'Priyanka Desai' },
  { emailSlug: 'trainer4', name: 'Marcus Lee' },
] as const

export interface AdvisorMember extends DemoScenario {
  age: number
  gender: 'male' | 'female'
  category: 'high_attention' | 'medium' | 'positive' | 'stable' | 'new'
  // Optional earlier InBody snapshot, inserted in addition to the scenario's
  // own (recent) inbodyDaysAgo report — used only for the "improving body
  // composition" member so real progress history exists to demonstrate.
  priorInbody?: { daysAgo: number; weightKg: number; smmKg: number; bodyFatPercentage: number; inbodyScore: number }
}

const poor2of3 = (dim: keyof RawAnswers, a: number, b: number, c: number): { daysAgo: number; raw: RawAnswers }[] => [
  { daysAgo: 0, raw: { ...GOOD, [dim]: a } },
  { daysAgo: 7, raw: { ...GOOD, [dim]: b } },
  { daysAgo: 14, raw: { ...GOOD, [dim]: c } },
]

export const ADVISOR_MEMBERS: AdvisorMember[] = [
  // ---- HIGH ATTENTION (8) — shapes proven in intelligenceScenarios.ts ----
  { emailSlug: 'm01', name: 'Aditi Sharma', age: 29, gender: 'female', category: 'high_attention',
    goal: 'muscle_gain', experience: 'intermediate', checkins: poor2of3('recovery', 1, 2, 4), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm02', name: 'Marcus Webb', age: 34, gender: 'male', category: 'high_attention',
    goal: 'strength', experience: 'intermediate', checkins: poor2of3('soreness', 4, 2, 5), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm03', name: 'Priya Nair', age: 24, gender: 'female', category: 'high_attention',
    goal: 'fitness', experience: 'beginner', checkins: poor2of3('energy', 1, 2, 4), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm04', name: 'Daniel Osei', age: 22, gender: 'male', category: 'high_attention',
    goal: 'strength', experience: 'beginner', checkins: poor2of3('workout_difficulty', 1, 1, 3), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm05', name: 'Sofia Martins', age: 31, gender: 'female', category: 'high_attention',
    goal: 'fat_loss', experience: 'intermediate', checkins: poor2of3('nutrition_adherence', 1, 2, 4), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm06', name: 'Kabir Malhotra', age: 27, gender: 'male', category: 'high_attention',
    goal: 'fitness', experience: 'beginner', checkins: [], attendanceDaysAgo: [], inbodyDaysAgo: 5 },
  { emailSlug: 'm07', name: 'Elena Petrova', age: 36, gender: 'female', category: 'high_attention',
    goal: 'fat_loss', experience: 'intermediate', checkins: [], attendanceDaysAgo: [1, 8, 15, 17, 19, 21], inbodyDaysAgo: 5 },
  { emailSlug: 'm08', name: 'Ryan Fitzgerald', age: 30, gender: 'male', category: 'high_attention',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { recovery: 1, soreness: 4, energy: 2, workout_difficulty: 3, nutrition_adherence: 4 } },
      { daysAgo: 7, raw: { recovery: 1, soreness: 5, energy: 2, workout_difficulty: 3, nutrition_adherence: 4 } },
      { daysAgo: 14, raw: { recovery: 1, soreness: 3, energy: 4, workout_difficulty: 3, nutrition_adherence: 4 } },
    ], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  // ---- MEDIUM / OPERATIONAL (7) ----
  { emailSlug: 'm09', name: 'Naomi Chen', age: 40, gender: 'female', category: 'medium',
    goal: 'muscle_gain', experience: 'advanced', checkins: [], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 50 },
  { emailSlug: 'm10', name: 'Victor Alonso', age: 33, gender: 'male', category: 'medium',
    goal: 'fitness', experience: 'intermediate', checkins: [{ daysAgo: 10, raw: GOOD }, { daysAgo: 32, raw: { ...GOOD, energy: 2 } }], attendanceDaysAgo: [10, 32], inbodyDaysAgo: 20 },
  { emailSlug: 'm11', name: 'Grace Okafor', age: 28, gender: 'female', category: 'medium',
    goal: 'fat_loss', experience: 'intermediate', checkins: [], attendanceDaysAgo: [16, 20, 24, 5], inbodyDaysAgo: 5 },
  { emailSlug: 'm12', name: 'Tomas Novak', age: 26, gender: 'male', category: 'medium',
    goal: 'strength', experience: 'intermediate', checkins: [{ daysAgo: 0, raw: { ...GOOD, recovery: 2 } }, { daysAgo: 7, raw: GOOD }, { daysAgo: 14, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm13', name: 'Aisha Rahman', age: 25, gender: 'female', category: 'medium',
    goal: 'fat_loss', experience: 'beginner', checkins: [{ daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 2 } }, { daysAgo: 7, raw: GOOD }, { daysAgo: 14, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm14', name: 'Lucas Ferreira', age: 32, gender: 'male', category: 'medium',
    goal: 'strength', experience: 'beginner', checkins: [{ daysAgo: 0, raw: { ...GOOD, workout_difficulty: 2 } }, { daysAgo: 7, raw: GOOD }, { daysAgo: 14, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm15', name: 'Ingrid Larsen', age: 29, gender: 'female', category: 'medium',
    goal: 'muscle_gain', experience: 'intermediate', checkins: [{ daysAgo: 0, raw: { ...GOOD, recovery: 2 } }, { daysAgo: 7, raw: { ...GOOD, soreness: 4 } }, { daysAgo: 14, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  // ---- POSITIVE / IMPROVING (7) — shape proven by consistency.positive ----
  { emailSlug: 'm16', name: 'Rahul Verma', age: 30, gender: 'male', category: 'positive',
    goal: 'fitness', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 5, workout_difficulty: 3 } },
      { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 2 } },
      { daysAgo: 13, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 4 } },
      { daysAgo: 21, raw: { ...GOOD, nutrition_adherence: 5, workout_difficulty: 3 } },
    ], attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5 },
  { emailSlug: 'm17', name: 'Chloe Bennett', age: 27, gender: 'female', category: 'positive',
    goal: 'fat_loss', experience: 'beginner',
    checkins: [
      { daysAgo: 1, raw: { ...GOOD, energy: 5 } }, { daysAgo: 8, raw: { ...GOOD, energy: 4 } },
      { daysAgo: 14, raw: GOOD }, { daysAgo: 22, raw: GOOD },
    ], attendanceDaysAgo: [1, 4, 8, 11, 15, 19, 23], inbodyDaysAgo: 5 },
  { emailSlug: 'm18', name: 'Omar Haddad', age: 35, gender: 'male', category: 'positive',
    goal: 'strength', experience: 'advanced',
    checkins: [
      { daysAgo: 2, raw: { ...GOOD, workout_difficulty: 3 } }, { daysAgo: 9, raw: { ...GOOD, workout_difficulty: 3 } },
      { daysAgo: 16, raw: { ...GOOD, workout_difficulty: 2 } }, { daysAgo: 24, raw: { ...GOOD, workout_difficulty: 3 } },
    ], attendanceDaysAgo: [2, 6, 9, 13, 17, 21, 25], inbodyDaysAgo: 5 },
  { emailSlug: 'm19', name: 'Yuki Tanaka', age: 26, gender: 'female', category: 'positive',
    goal: 'fat_loss', experience: 'intermediate',
    checkins: [
      { daysAgo: 3, raw: GOOD }, { daysAgo: 10, raw: GOOD }, { daysAgo: 17, raw: GOOD }, { daysAgo: 25, raw: GOOD },
    ], attendanceDaysAgo: [3, 7, 10, 14, 18, 22, 26], inbodyDaysAgo: 5,
    priorInbody: { daysAgo: 75, weightKg: 68, smmKg: 26.5, bodyFatPercentage: 27.8, inbodyScore: 64 } },
  { emailSlug: 'm20', name: 'Samuel Kim', age: 31, gender: 'male', category: 'positive',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 1, raw: GOOD }, { daysAgo: 8, raw: GOOD }, { daysAgo: 15, raw: GOOD }, { daysAgo: 23, raw: GOOD },
    ], attendanceDaysAgo: [1, 5, 8, 12, 16, 20, 24], inbodyDaysAgo: 5 },
  { emailSlug: 'm21', name: 'Isabella Rossi', age: 28, gender: 'female', category: 'positive',
    goal: 'fat_loss', experience: 'beginner',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 5 } }, { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 5 } },
      { daysAgo: 14, raw: { ...GOOD, nutrition_adherence: 4 } }, { daysAgo: 22, raw: { ...GOOD, nutrition_adherence: 5 } },
    ], attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5 },
  { emailSlug: 'm22', name: 'Noah Thompson', age: 33, gender: 'male', category: 'positive',
    goal: 'strength', experience: 'advanced',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, recovery: 5 } }, { daysAgo: 7, raw: { ...GOOD, recovery: 4 } },
      { daysAgo: 14, raw: { ...GOOD, recovery: 5 } }, { daysAgo: 21, raw: { ...GOOD, recovery: 4 } },
    ], attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5 },

  // ---- STABLE / LOW-ATTENTION (5) — shape proven by healthy/no-attention ----
  { emailSlug: 'm23', name: 'Meera Iyer', age: 30, gender: 'female', category: 'stable',
    goal: 'fitness', experience: 'intermediate', checkins: [{ daysAgo: 3, raw: GOOD }, { daysAgo: 10, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },
  { emailSlug: 'm24', name: 'Connor Walsh', age: 37, gender: 'male', category: 'stable',
    goal: 'strength', experience: 'advanced', checkins: [{ daysAgo: 4, raw: GOOD }, { daysAgo: 11, raw: GOOD }], attendanceDaysAgo: [3, 10, 17], inbodyDaysAgo: 5 },
  { emailSlug: 'm25', name: 'Fatima Zahra', age: 24, gender: 'female', category: 'stable',
    goal: 'fat_loss', experience: 'beginner', checkins: [{ daysAgo: 2, raw: GOOD }, { daysAgo: 9, raw: GOOD }], attendanceDaysAgo: [1, 8, 15], inbodyDaysAgo: 5 },
  { emailSlug: 'm26', name: 'Henry Duval', age: 29, gender: 'male', category: 'stable',
    goal: 'muscle_gain', experience: 'intermediate', checkins: [{ daysAgo: 5, raw: GOOD }, { daysAgo: 12, raw: GOOD }], attendanceDaysAgo: [4, 11, 18], inbodyDaysAgo: 5 },
  { emailSlug: 'm27', name: 'Layla Haidari', age: 26, gender: 'female', category: 'stable',
    goal: 'fitness', experience: 'intermediate', checkins: [{ daysAgo: 3, raw: GOOD }, { daysAgo: 10, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  // ---- NEW / INSUFFICIENT DATA (3) — deliberately thin history ----
  { emailSlug: 'm28', name: 'Ben Carter', age: 23, gender: 'male', category: 'new',
    goal: 'fitness', experience: 'beginner', checkins: [], attendanceDaysAgo: [3], inbodyDaysAgo: 4 },
  { emailSlug: 'm29', name: 'Zara Ahmed', age: 21, gender: 'female', category: 'new',
    goal: 'fat_loss', experience: 'beginner', checkins: [{ daysAgo: 2, raw: GOOD }], attendanceDaysAgo: [2], inbodyDaysAgo: 3 },
  { emailSlug: 'm30', name: 'Theo Nilsson', age: 24, gender: 'male', category: 'new',
    goal: 'muscle_gain', experience: 'beginner', checkins: [], attendanceDaysAgo: [], inbodyDaysAgo: 2 },
]
