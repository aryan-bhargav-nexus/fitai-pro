// Shared fictional-member story data — Website Phase 1 foundation.
//
// Every future home-story section (Phase 2+) should import from this one
// module rather than hardcoding the member's name/data locally — that is
// the mechanical guarantee that "the member shown early in the page is the
// same member surfaced later in Trainer Intelligence" (the architecture
// report's core storytelling principle), not just a copywriting convention.
//
// Fictional member, per the Founder's approved modification: ARJUN MEHTA.
// Never real member data.
//
// Website Phase 3 permanent rule: Arjun must always be presented as a
// clearly-labeled Demo Member — never as a testimonial, real customer, or
// case study. See DEMO_LABEL below and components/home-story/shared/
// DemoMemberBadge.tsx, which every surface showing his identity should use.
export const DEMO_LABEL = 'Demo Member'
//
// Every field below maps to an ACTUALLY DEPLOYED Vytal capability — nothing
// here implies Phase 5B AI memory retrieval, Controlled Adaptation,
// automatic plan changes, or any other unbuilt feature. Where a field
// mirrors a real product constant (evidence sentences, recommended
// actions, priority scoring), the source file is named in a comment so a
// future product change can be checked against this story data by hand.

export type PrimaryGoal = 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness'
export type TrainingExperience = 'beginner' | 'intermediate' | 'advanced'
export type DietaryPreference = 'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian'

export interface StoryProfile {
  name: string
  age: number
  gender: 'male' | 'female' | 'other'
  primaryGoal: PrimaryGoal
  trainingExperience: TrainingExperience
  daysAvailable: number
  dietaryPreference: DietaryPreference
}

export interface StoryBca {
  weightKg: number
  bodyFatPercentage: number
  skeletalMuscleKg: number
  bmi: number
  bmrKcal: number
  visceralFat: number
  inbodyScore: number
}

// Website Phase 3 addition — mirrors the real product's assessment shape
// (see the "## Fitness Status Overview / ## Primary Focus Areas / ## Goal
// Feasibility" markdown sections generated in app/api/generate-plans and
// used verbatim as demo content in app/api/seed-demo/route.ts's
// DEMO_ASSESSMENT), trimmed to the 3 fields a marketing recreation needs.
export interface StoryAssessment {
  statusOverview: string
  primaryFocusAreas: string
  goalFeasibility: string
}

export interface StoryWorkoutExercise {
  name: string
  sets: number
  reps: string
  rest: string
  cue: string
}

export interface StorySampleMeal {
  meal: string
  description: string
}

export interface StoryPlan {
  workoutName: string
  workoutFocus: string
  workoutExercises: StoryWorkoutExercise[]
  workoutOverview: string
  dailyCalories: number
  proteinG: number
  carbsG: number
  fatsG: number
  nutritionOverview: string
  sampleMeals: StorySampleMeal[]
}

// The 5 real weekly check-in dimensions (lib/checkins/questions.ts). Raw
// 1-5 answers with their normalized 0-100 scores, computed with the exact
// direction-aware formula in lib/checkins/normalize.ts so this story data
// never silently drifts from how the product actually scores a check-in.
export interface StoryCheckin {
  weekLabel: string
  energyRaw: number
  energyScore: number
  recoveryRaw: number
  recoveryScore: number
  sorenessRaw: number
  sorenessScore: number
  workoutDifficultyRaw: number
  workoutDifficultyScore: number
  nutritionAdherenceRaw: number
  nutritionAdherenceScore: number
}

export interface StorySignal {
  signalType: 'recovery.concern'
  severity: 'medium'
  primaryReasonLabel: string // mirrors lib/intelligence/config.ts SIGNAL_TYPE_LABELS
  evidenceSentence: string   // mirrors lib/intelligence/prioritization.ts formatSignalEvidence()
  recommendedAction: string  // mirrors lib/intelligence/config.ts RECOMMENDED_ACTIONS
}

export interface StoryIntelligenceCard {
  priorityLevel: 'high' // mirrors the real scoring in lib/intelligence/config.ts at these inputs
  workflowStatus: 'unreviewed'
}

export interface MemberStory {
  member: StoryProfile
  bca: StoryBca
  assessment: StoryAssessment
  plan: StoryPlan
  checkins: StoryCheckin[]
  signal: StorySignal
  intelligenceCard: StoryIntelligenceCard
}

export const memberStory: MemberStory = {
  member: {
    name: 'Arjun Mehta',
    age: 29,
    gender: 'male',
    primaryGoal: 'muscle_gain',
    trainingExperience: 'intermediate',
    daysAvailable: 4,
    dietaryPreference: 'vegetarian',
  },

  bca: {
    weightKg: 76,
    bodyFatPercentage: 19.4,
    skeletalMuscleKg: 33.2,
    bmi: 24.6,
    bmrKcal: 1690,
    visceralFat: 9,
    inbodyScore: 74,
  },

  // Grounded directly in Arjun's own BCA/goal/experience fields above —
  // no new facts invented, only a representative single day and macro
  // breakdown, per Part 17/18's "do not show the entire plan."
  assessment: {
    statusOverview: 'An intermediate base — InBody score 74, 33.2 kg skeletal muscle mass, 19.4% body fat. Priority is lean mass and structured progressive overload.',
    primaryFocusAreas: 'Progressive hypertrophy across a 4-day push/pull/legs split, matched to his current training experience and recovery capacity.',
    goalFeasibility: 'Steady lean-mass gain over 12–16 weeks is realistic with consistent training and adequate protein intake.',
  },

  plan: {
    workoutName: 'Hypertrophy — 4 Day Split',
    workoutFocus: 'Day 2 — Push (Chest, Shoulders, Triceps)',
    workoutExercises: [
      { name: 'Barbell Bench Press', sets: 4, reps: '8', rest: '90s', cue: 'Control the descent, drive through mid-foot' },
      { name: 'Seated DB Shoulder Press', sets: 3, reps: '10', rest: '75s', cue: 'Ribs down, avoid arching the lower back' },
      { name: 'Cable Triceps Pushdown', sets: 3, reps: '12', rest: '60s', cue: 'Keep elbows pinned to your sides' },
    ],
    workoutOverview: 'Progressive overload across push, pull and leg days, built around Arjun\'s intermediate experience and 4-day availability.',
    dailyCalories: 2550,
    proteinG: 165,
    carbsG: 290,
    fatsG: 70,
    nutritionOverview: 'A structured vegetarian surplus, protein-prioritised across four meals.',
    sampleMeals: [
      { meal: 'Breakfast', description: 'Paneer and oats bowl with whey protein' },
      { meal: 'Lunch', description: 'Rajma, brown rice and mixed vegetables' },
    ],
  },

  // Week-over-week recovery trending poor while every other dimension
  // stays healthy — the deliberate, narrow story this data exists to tell.
  // Raw/score pairs computed exactly as normalizeScore() would:
  // higher_better: round(((raw-1)/4)*100); lower_better: round(((5-raw)/4)*100);
  // target_middle: round(100-(|raw-3|/2)*100).
  checkins: [
    {
      weekLabel: 'Week 1',
      energyRaw: 4, energyScore: 75,
      recoveryRaw: 4, recoveryScore: 75,
      sorenessRaw: 2, sorenessScore: 75,
      workoutDifficultyRaw: 3, workoutDifficultyScore: 100,
      nutritionAdherenceRaw: 4, nutritionAdherenceScore: 75,
    },
    {
      weekLabel: 'Week 2',
      energyRaw: 4, energyScore: 75,
      recoveryRaw: 2, recoveryScore: 25, // poor (<=25) — 1st occurrence
      sorenessRaw: 2, sorenessScore: 75,
      workoutDifficultyRaw: 3, workoutDifficultyScore: 100,
      nutritionAdherenceRaw: 4, nutritionAdherenceScore: 75,
    },
    {
      weekLabel: 'Week 3',
      energyRaw: 4, energyScore: 75,
      recoveryRaw: 1, recoveryScore: 0, // poor (<=25) — 2nd occurrence -> triggers recovery.concern
      sorenessRaw: 2, sorenessScore: 75,
      workoutDifficultyRaw: 3, workoutDifficultyScore: 100,
      nutritionAdherenceRaw: 4, nutritionAdherenceScore: 75,
    },
  ],

  // 2 of the last 3 check-ins poor -> MEDIUM severity, exactly matching
  // lib/signals/rules/checkinStreakRule.ts (STREAK_MIN_POOR_COUNT=2,
  // requires all 3 poor for HIGH, which this data deliberately does not do).
  signal: {
    signalType: 'recovery.concern',
    severity: 'medium',
    primaryReasonLabel: 'Recovery Concern',
    evidenceSentence: 'Poor recovery reported in 2 of the last 3 weekly check-ins.',
    recommendedAction: 'Review recent training load and speak with the member about recovery.',
  },

  // Score = SEVERITY_POINTS.medium(20) + new-signal bonus(15) +
  // unreviewed bonus(10) = 45 -> "high" under PRIORITY_LEVEL_THRESHOLDS
  // (lib/intelligence/config.ts). Illustrative, not arbitrary.
  intelligenceCard: {
    priorityLevel: 'high',
    workflowStatus: 'unreviewed',
  },
}
