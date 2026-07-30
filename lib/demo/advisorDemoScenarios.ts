// Strategic Advisor Demo environment — a second, fully isolated synthetic
// gym (own owner, own trainers, own 30 members) layered on top of the
// existing seed-demo infrastructure. Reuses the same DemoScenario shape and
// row builders as lib/demo/intelligenceScenarios.ts.
//
// v2 (Advisor Demo Gym v2 blueprint, approved) — every member below is one
// of 8 personas (High Performer, Weight Loss Journey, Muscle Gain, Needs
// Motivation, Rehabilitation, At Risk, Stable/Low-Maintenance, New Member),
// scripted so the REAL signal engine (lib/signals/rules/*, unchanged here)
// naturally produces: 10 Attention members spread across 10 distinct signal
// types (no attendance repetition), 10 Positive Recognition members with 10
// distinct evidence flavors, 6 deliberately-quiet Stable members, and 4
// Onboarding members correctly too new to be flagged. Nothing here writes a
// signal or feed row directly — the seed route still runs the real
// rebuildMemberState/rebuildMemberSignals/rebuildMemberMemories pipeline
// over this data, exactly as before.
//
// Freshness note (root cause of v1's attendance-dominated feed): only
// attendance.inactive and bca.reassessment_overdue are re-evaluated by the
// daily cron sweep (app/api/cron/evaluate-signals) against these fixed,
// seed-time-relative dates — every other signal here is event-triggered
// only and freezes at whatever this file produces at seed time. "Safe"
// members (everyone except m01/m09, who are deliberately scripted past the
// attendance/BCA thresholds) are seeded with attendance ≤5 days old and BCA
// ≤15 days old, giving roughly a 5-7 day shelf life before a reseed is
// needed — see the plan file for the full margin rationale. This file does
// not and cannot fix that architecture; it only scripts around it.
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

// Optional earlier InBody snapshot — when present alongside inbodyDaysAgo's
// (recent) report, it gives a real before/after delta to point to on a
// Positive member's profile. Never itself a signal; purely narrative data
// the intelligence engine doesn't read.
export interface InbodySnapshot {
  daysAgo: number
  weightKg: number
  smmKg: number
  bodyFatPercentage: number
  bmi: number
  bmrKcal: number
  visceralFat: number
  inbodyScore: number
}

// completed workout_sessions to seed for workout.adherence_declining (the
// one signal type that needs real logged-session data, which the generator
// otherwise never writes at all). previousDaysAgo entries must land 14-28
// days ago, recentDaysAgo entries 0-14 days ago, to line up with
// WORKOUT_DECLINE_WINDOW_DAYS in lib/signals/config.ts.
export interface WorkoutSessionsSpec {
  previousDaysAgo: number[]
  recentDaysAgo: number[]
}

export interface AdvisorMember extends DemoScenario {
  age: number
  gender: 'male' | 'female'
  // Narrative label only (matches the approved persona table) — never read
  // by the intelligence engine. `category` below is the one field the seed
  // route actually branches on.
  persona: string
  category: 'high_attention' | 'medium' | 'positive' | 'stable' | 'new'
  priorInbody?: InbodySnapshot
  // Overrides the flat default current-InBody values every member otherwise
  // shares — lets a persona's CURRENT body composition, not just its prior
  // snapshot, actually differ (a weight-loss member's numbers should look
  // different from a muscle-gain member's).
  currentInbody?: Omit<InbodySnapshot, 'daysAgo'>
  workoutSessions?: WorkoutSessionsSpec
}

const poor2of3 = (dim: keyof RawAnswers, a: number, b: number, c: number): { daysAgo: number; raw: RawAnswers }[] => [
  { daysAgo: 0, raw: { ...GOOD, [dim]: a } },
  { daysAgo: 7, raw: { ...GOOD, [dim]: b } },
  { daysAgo: 14, raw: { ...GOOD, [dim]: c } },
]

export const ADVISOR_MEMBERS: AdvisorMember[] = [
  // ============================================================
  // ATTENTION (10) — one member per signal type, at most 2 sharing any one
  // primary reason. m10 is the deliberate multi-signal "urgent" card.
  // ============================================================
  { emailSlug: 'm01', name: 'Ananya Krishnan', age: 32, gender: 'female', persona: 'At Risk', category: 'high_attention',
    goal: 'fitness', experience: 'intermediate',
    checkins: [],
    // Was a regular (roughly weekly) attender, then stopped 24 days ago —
    // attendance.inactive fires HIGH (>=14 days) with wide margin.
    attendanceDaysAgo: [24, 31, 38], inbodyDaysAgo: 10 },

  { emailSlug: 'm02', name: 'Derek Osei', age: 27, gender: 'male', persona: 'Needs Motivation', category: 'high_attention',
    goal: 'fat_loss', experience: 'beginner',
    checkins: [],
    // previous(14-28d)=4, recent(0-14d)=2 -> 40%+ drop, absolute drop 2 -> attendance.declining MEDIUM.
    attendanceDaysAgo: [3, 10, 17, 19, 21, 24], inbodyDaysAgo: 10 },

  { emailSlug: 'm03', name: 'Farah Haddad', age: 29, gender: 'female', persona: 'Needs Motivation', category: 'high_attention',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: poor2of3('recovery', 1, 2, 4), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm04', name: 'Julian Castillo', age: 35, gender: 'male', persona: 'Rehabilitation', category: 'high_attention',
    goal: 'fitness', experience: 'intermediate',
    checkins: poor2of3('soreness', 4, 2, 5), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm05', name: 'Meiko Sato', age: 24, gender: 'female', persona: 'Needs Motivation', category: 'high_attention',
    goal: 'fitness', experience: 'beginner',
    checkins: poor2of3('energy', 1, 2, 4), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm06', name: 'Ivan Petrov', age: 31, gender: 'male', persona: 'Weight Loss Journey', category: 'high_attention',
    goal: 'fat_loss', experience: 'intermediate',
    checkins: poor2of3('nutrition_adherence', 1, 2, 4), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm07', name: 'Zainab Yusuf', age: 26, gender: 'female', persona: 'Muscle Gain', category: 'high_attention',
    goal: 'strength', experience: 'beginner',
    checkins: poor2of3('workout_difficulty', 1, 1, 3), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm08', name: 'Tomasz Wolski', age: 33, gender: 'male', persona: 'Needs Motivation', category: 'high_attention',
    goal: 'fitness', experience: 'advanced',
    // raw=5 twice of 3 -> workout.too_easy MEDIUM (hard-capped regardless).
    checkins: poor2of3('workout_difficulty', 5, 5, 3), attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm09', name: 'Priya Chandran', age: 30, gender: 'female', persona: 'At Risk', category: 'high_attention',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [],
    // Still attending — just hasn't been back for a reassessment in 50 days.
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 50 },

  { emailSlug: 'm10', name: "Liam O'Connor", age: 28, gender: 'male', persona: 'Rehabilitation', category: 'high_attention',
    goal: 'strength', experience: 'intermediate',
    // recovery 1/1/1 (3 of 3, full window) -> HIGH. soreness 4/5/3 (2 of 3) -> MEDIUM.
    // energy/workout/nutrition held at GOOD so no unintended 4th/5th signal.
    checkins: [
      { daysAgo: 0, raw: { recovery: 1, soreness: 4, energy: 4, workout_difficulty: 3, nutrition_adherence: 4 } },
      { daysAgo: 7, raw: { recovery: 1, soreness: 5, energy: 4, workout_difficulty: 3, nutrition_adherence: 4 } },
      { daysAgo: 14, raw: { recovery: 1, soreness: 3, energy: 4, workout_difficulty: 3, nutrition_adherence: 4 } },
    ],
    attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5,
    // previous(14-28d) 5 completed, recent(0-14d) 1 completed -> ratio 1<=3, drop 4>=2 -> workout.adherence_declining MEDIUM.
    workoutSessions: { previousDaysAgo: [15, 18, 21, 24, 27], recentDaysAgo: [3] } },

  // ============================================================
  // POSITIVE RECOGNITION (10) — 10 distinct evidence flavors, all firing
  // the same consistency.positive signal via real thresholds (>=3 of the
  // last 4 check-ins strong, >=6 attendances in 28 days).
  // ============================================================
  { emailSlug: 'm11', name: 'Camila Rios', age: 28, gender: 'female', persona: 'High Performer', category: 'positive',
    goal: 'fitness', experience: 'intermediate',
    checkins: [{ daysAgo: 1, raw: GOOD }, { daysAgo: 8, raw: GOOD }, { daysAgo: 15, raw: GOOD }, { daysAgo: 22, raw: GOOD }],
    attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5 },

  { emailSlug: 'm12', name: 'Andre Silva', age: 30, gender: 'male', persona: 'High Performer', category: 'positive',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 2, raw: { ...GOOD, workout_difficulty: 3 } }, { daysAgo: 9, raw: { ...GOOD, workout_difficulty: 2 } },
      { daysAgo: 16, raw: { ...GOOD, workout_difficulty: 3 } }, { daysAgo: 23, raw: { ...GOOD, workout_difficulty: 2 } },
    ],
    attendanceDaysAgo: [3, 7, 11, 14, 18, 22, 26], inbodyDaysAgo: 5,
    currentInbody: { weightKg: 76.0, smmKg: 35.2, bodyFatPercentage: 16.8, bmi: 23.9, bmrKcal: 1780, visceralFat: 6, inbodyScore: 80 },
    priorInbody: { daysAgo: 70, weightKg: 78.5, smmKg: 31.5, bodyFatPercentage: 19.6, bmi: 24.6, bmrKcal: 1700, visceralFat: 8, inbodyScore: 70 } },

  { emailSlug: 'm13', name: 'Noor Al-Sayed', age: 34, gender: 'female', persona: 'High Performer', category: 'positive',
    goal: 'strength', experience: 'advanced',
    checkins: [{ daysAgo: 1, raw: GOOD }, { daysAgo: 8, raw: GOOD }, { daysAgo: 15, raw: GOOD }, { daysAgo: 22, raw: GOOD }],
    attendanceDaysAgo: [2, 6, 9, 13, 17, 21, 25], inbodyDaysAgo: 5 },

  { emailSlug: 'm14', name: 'Ethan Brooks', age: 25, gender: 'male', persona: 'High Performer', category: 'positive',
    goal: 'fitness', experience: 'beginner',
    // An "improving" arc — every checkin still clears the bar, but not
    // uniformly maxed out like m11/m13.
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 5, workout_difficulty: 3 } },
      { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 3 } },
      { daysAgo: 14, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 4 } },
      { daysAgo: 21, raw: { ...GOOD, nutrition_adherence: 4, workout_difficulty: 2 } },
    ],
    attendanceDaysAgo: [2, 6, 10, 14, 19, 24], inbodyDaysAgo: 5 },

  { emailSlug: 'm15', name: 'Suri Park', age: 27, gender: 'female', persona: 'High Performer', category: 'positive',
    goal: 'fat_loss', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 4 } }, { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 5 } },
      { daysAgo: 14, raw: { ...GOOD, nutrition_adherence: 4 } }, { daysAgo: 21, raw: { ...GOOD, nutrition_adherence: 5 } },
    ],
    attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5 },

  { emailSlug: 'm16', name: 'Hendrick Visser', age: 44, gender: 'male', persona: 'High Performer', category: 'positive',
    goal: 'strength', experience: 'advanced',
    checkins: [{ daysAgo: 2, raw: GOOD }, { daysAgo: 9, raw: GOOD }, { daysAgo: 16, raw: GOOD }, { daysAgo: 23, raw: GOOD }],
    attendanceDaysAgo: [3, 7, 11, 15, 19, 23, 27], inbodyDaysAgo: 5 },

  { emailSlug: 'm17', name: 'Gabriel Nunes', age: 29, gender: 'male', persona: 'Weight Loss Journey', category: 'positive',
    goal: 'fat_loss', experience: 'intermediate',
    checkins: [
      { daysAgo: 0, raw: { ...GOOD, nutrition_adherence: 5 } }, { daysAgo: 7, raw: { ...GOOD, nutrition_adherence: 5 } },
      { daysAgo: 14, raw: { ...GOOD, nutrition_adherence: 4 } }, { daysAgo: 22, raw: { ...GOOD, nutrition_adherence: 5 } },
    ],
    attendanceDaysAgo: [2, 6, 10, 13, 18, 22, 26], inbodyDaysAgo: 5,
    // Real fat% drop: 29.6% -> 19.0% over ~10 weeks.
    currentInbody: { weightKg: 79.0, smmKg: 33.0, bodyFatPercentage: 19.0, bmi: 25.0, bmrKcal: 1690, visceralFat: 8, inbodyScore: 74 },
    priorInbody: { daysAgo: 70, weightKg: 88.5, smmKg: 31.0, bodyFatPercentage: 29.6, bmi: 28.0, bmrKcal: 1750, visceralFat: 13, inbodyScore: 58 } },

  { emailSlug: 'm18', name: 'Amara Nwosu', age: 26, gender: 'female', persona: 'Weight Loss Journey', category: 'positive',
    goal: 'fat_loss', experience: 'beginner',
    checkins: [{ daysAgo: 1, raw: GOOD }, { daysAgo: 8, raw: GOOD }, { daysAgo: 15, raw: GOOD }, { daysAgo: 22, raw: GOOD }],
    // 7/7 weeks — shows up no matter what.
    attendanceDaysAgo: [1, 5, 8, 12, 16, 20, 24], inbodyDaysAgo: 5,
    priorInbody: { daysAgo: 70, weightKg: 79.0, smmKg: 30.0, bodyFatPercentage: 22.0, bmi: 26.5, bmrKcal: 1600, visceralFat: 10, inbodyScore: 67 } },

  { emailSlug: 'm19', name: 'Felix Bergman', age: 32, gender: 'male', persona: 'Muscle Gain', category: 'positive',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 2, raw: { ...GOOD, workout_difficulty: 3 } }, { daysAgo: 9, raw: { ...GOOD, workout_difficulty: 2 } },
      { daysAgo: 16, raw: { ...GOOD, workout_difficulty: 4 } }, { daysAgo: 23, raw: { ...GOOD, workout_difficulty: 3 } },
    ],
    attendanceDaysAgo: [2, 6, 9, 13, 17, 21, 25], inbodyDaysAgo: 5,
    currentInbody: { weightKg: 83.0, smmKg: 37.5, bodyFatPercentage: 15.5, bmi: 24.8, bmrKcal: 1850, visceralFat: 6, inbodyScore: 82 },
    priorInbody: { daysAgo: 70, weightKg: 79.0, smmKg: 33.0, bodyFatPercentage: 18.2, bmi: 23.6, bmrKcal: 1760, visceralFat: 8, inbodyScore: 71 } },

  { emailSlug: 'm20', name: 'Ritika Malhotra', age: 25, gender: 'female', persona: 'Muscle Gain', category: 'positive',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [
      { daysAgo: 1, raw: { ...GOOD, workout_difficulty: 2 } }, { daysAgo: 8, raw: { ...GOOD, workout_difficulty: 3 } },
      { daysAgo: 15, raw: { ...GOOD, workout_difficulty: 3 } }, { daysAgo: 22, raw: { ...GOOD, workout_difficulty: 2 } },
    ],
    attendanceDaysAgo: [2, 6, 10, 13, 17, 21, 25], inbodyDaysAgo: 5 },

  // ============================================================
  // STABLE (6) — present and fine, deliberately below both the negative
  // streak minimum (2 poor of 3) and the positive-consistency minimum
  // (3-4 checkins + 6 attendances). A believable, intentionally-sized
  // minority (20%), not an accident.
  // ============================================================
  { emailSlug: 'm21', name: 'Owen Baxter', age: 36, gender: 'male', persona: 'Weight Loss Journey', category: 'stable',
    goal: 'fat_loss', experience: 'intermediate',
    checkins: [{ daysAgo: 3, raw: GOOD }, { daysAgo: 10, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm22', name: 'Leila Moradi', age: 29, gender: 'female', persona: 'Muscle Gain', category: 'stable',
    goal: 'muscle_gain', experience: 'intermediate',
    checkins: [{ daysAgo: 4, raw: GOOD }, { daysAgo: 11, raw: GOOD }], attendanceDaysAgo: [3, 10, 17], inbodyDaysAgo: 5 },

  { emailSlug: 'm23', name: 'Sana Iqbal', age: 31, gender: 'female', persona: 'Stable / Low-Maintenance', category: 'stable',
    goal: 'fitness', experience: 'intermediate',
    checkins: [{ daysAgo: 2, raw: GOOD }, { daysAgo: 9, raw: GOOD }], attendanceDaysAgo: [1, 8, 15], inbodyDaysAgo: 5 },

  { emailSlug: 'm24', name: 'Marcus Delgado', age: 38, gender: 'male', persona: 'Stable / Low-Maintenance', category: 'stable',
    goal: 'strength', experience: 'advanced',
    checkins: [{ daysAgo: 5, raw: GOOD }, { daysAgo: 12, raw: GOOD }], attendanceDaysAgo: [4, 11, 18], inbodyDaysAgo: 5 },

  { emailSlug: 'm25', name: 'Yara Haidari', age: 27, gender: 'female', persona: 'Stable / Low-Maintenance', category: 'stable',
    goal: 'fitness', experience: 'intermediate',
    checkins: [{ daysAgo: 3, raw: GOOD }, { daysAgo: 10, raw: GOOD }], attendanceDaysAgo: [2, 9, 16], inbodyDaysAgo: 5 },

  { emailSlug: 'm26', name: 'Callum Reid', age: 30, gender: 'male', persona: 'Stable / Low-Maintenance', category: 'stable',
    goal: 'fat_loss', experience: 'beginner',
    checkins: [{ daysAgo: 4, raw: GOOD }, { daysAgo: 11, raw: GOOD }], attendanceDaysAgo: [3, 10, 17], inbodyDaysAgo: 5 },

  // ============================================================
  // NEW / ONBOARDING (4) — deliberately thin history; correctly generates
  // no signal in either direction, not a gap.
  // ============================================================
  { emailSlug: 'm27', name: 'Ines Ferreira', age: 24, gender: 'female', persona: 'New Member', category: 'new',
    goal: 'fitness', experience: 'beginner', checkins: [], attendanceDaysAgo: [2], inbodyDaysAgo: 2 },

  { emailSlug: 'm28', name: 'Tobias Wagner', age: 26, gender: 'male', persona: 'New Member', category: 'new',
    goal: 'fat_loss', experience: 'beginner', checkins: [{ daysAgo: 3, raw: GOOD }], attendanceDaysAgo: [3], inbodyDaysAgo: 3 },

  { emailSlug: 'm29', name: 'Aaliyah Brown', age: 23, gender: 'female', persona: 'New Member', category: 'new',
    goal: 'muscle_gain', experience: 'beginner', checkins: [], attendanceDaysAgo: [6], inbodyDaysAgo: 6 },

  { emailSlug: 'm30', name: 'Kenji Watanabe', age: 22, gender: 'male', persona: 'New Member', category: 'new',
    // Plan generated over a week ago, hasn't attended yet — still under the
    // 10-day attendance.inactive threshold via the planGeneratedAt fallback.
    goal: 'fitness', experience: 'beginner', checkins: [], attendanceDaysAgo: [], inbodyDaysAgo: 8 },
]
