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

export interface StoryPlan {
  workoutName: string
  workoutOverview: string
  nutritionOverview: string
  dailyCalories: number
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

  plan: {
    workoutName: 'Hypertrophy — 4 Day Split',
    workoutOverview: 'Progressive overload across push, pull and leg days, built around Arjun\'s available equipment.',
    nutritionOverview: 'A structured vegetarian surplus, protein-prioritised across four meals.',
    dailyCalories: 2550,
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
