// Centralized, typed question registry for the weekly check-in. Nothing in
// the UI or API layer should hardcode question wording/options — it all
// comes from here so the 5 core dimensions and their normalization rules
// stay in exactly one place.

export type Direction = 'higher_better' | 'lower_better' | 'target_middle'
export type CoreDimension = 'energy' | 'recovery' | 'soreness' | 'workout_difficulty' | 'nutrition_adherence'

export interface ScaleOption {
  value: 1 | 2 | 3 | 4 | 5
  label: string
}

export interface CoreQuestion {
  key: CoreDimension
  text: string
  type: 'scale'
  direction: Direction
  options: ScaleOption[]
}

// Motivation was evaluated per the brief and deliberately deferred entirely
// (not a 6th core question, not a follow-up) — 5 dimensions keeps the
// default check-in inside the 30-90 second target; a 6th adds real time
// without a deterministic-rules use for it yet. Revisit in a later phase.

export const CORE_QUESTIONS: CoreQuestion[] = [
  {
    key: 'energy',
    text: 'How has your energy felt this week?',
    type: 'scale',
    direction: 'higher_better',
    options: [
      { value: 1, label: 'Very Low' },
      { value: 2, label: 'Low' },
      { value: 3, label: 'Okay' },
      { value: 4, label: 'Good' },
      { value: 5, label: 'Excellent' },
    ],
  },
  {
    key: 'recovery',
    text: 'How well have you been recovering between workouts?',
    type: 'scale',
    direction: 'higher_better',
    options: [
      { value: 1, label: 'Very Poor' },
      { value: 2, label: 'Poor' },
      { value: 3, label: 'Okay' },
      { value: 4, label: 'Good' },
      { value: 5, label: 'Excellent' },
    ],
  },
  {
    key: 'soreness',
    text: 'How sore have you felt after training?',
    type: 'scale',
    // Inverted: a HIGH raw answer (extreme soreness) is a WORSE outcome —
    // normalize.ts must not treat this like the other higher-better scales.
    direction: 'lower_better',
    options: [
      { value: 1, label: 'None' },
      { value: 2, label: 'Mild' },
      { value: 3, label: 'Moderate' },
      { value: 4, label: 'High' },
      { value: 5, label: 'Extreme' },
    ],
  },
  {
    key: 'workout_difficulty',
    text: 'How manageable have your workouts felt?',
    type: 'scale',
    // Non-linear: 3 ("Manageable") is the ideal answer — both 1 and 5 are
    // suboptimal in different directions. Never average this with the
    // higher-better dimensions.
    direction: 'target_middle',
    options: [
      { value: 1, label: 'Far Too Difficult' },
      { value: 2, label: 'Difficult' },
      { value: 3, label: 'Manageable' },
      { value: 4, label: 'Comfortable' },
      { value: 5, label: 'Too Easy' },
    ],
  },
  {
    key: 'nutrition_adherence',
    text: 'How easy was it to follow your nutrition plan this week?',
    type: 'scale',
    direction: 'higher_better',
    options: [
      { value: 1, label: 'Very Difficult' },
      { value: 2, label: 'Difficult' },
      { value: 3, label: 'Manageable' },
      { value: 4, label: 'Easy' },
      { value: 5, label: 'Very Easy' },
    ],
  },
]

export const CORE_QUESTION_MAP: Record<CoreDimension, CoreQuestion> = Object.fromEntries(
  CORE_QUESTIONS.map(q => [q.key, q]),
) as Record<CoreDimension, CoreQuestion>

export const OPTIONAL_NOTE_MAX_LENGTH = 500
export const OPTIONAL_NOTE_PROMPT = 'Anything else you want Vytal to know about this week?'

// -------------------- Adaptive follow-up question definitions --------------------

export type FollowUpRuleKey =
  | 'low_energy' | 'poor_recovery' | 'high_soreness'
  | 'workout_too_hard' | 'workout_too_easy' | 'nutrition_hard'

export interface FollowUpQuestion {
  ruleKey: FollowUpRuleKey
  triggeredBy: CoreDimension
  questionKey: string
  text: string
  type: 'multiple_choice'
  options: string[]
}

export const FOLLOWUP_QUESTIONS: Record<FollowUpRuleKey, FollowUpQuestion> = {
  low_energy: {
    ruleKey: 'low_energy',
    triggeredBy: 'energy',
    questionKey: 'energy_low_timing',
    text: 'Your energy has been quite low this week. When do you notice it most?',
    type: 'multiple_choice',
    options: ['Before workouts', 'During workouts', 'After workouts', 'Throughout the day', 'Not sure'],
  },
  poor_recovery: {
    ruleKey: 'poor_recovery',
    triggeredBy: 'recovery',
    questionKey: 'recovery_blocker',
    text: "What's been getting in the way of your recovery?",
    type: 'multiple_choice',
    options: ['Sleep', 'Stress', 'Soreness', 'Schedule', 'Not sure'],
  },
  high_soreness: {
    ruleKey: 'high_soreness',
    triggeredBy: 'soreness',
    questionKey: 'soreness_area',
    text: 'Which area has been feeling the most sore?',
    type: 'multiple_choice',
    options: ['Upper body', 'Lower body', 'Back', 'Multiple areas', 'Other'],
  },
  workout_too_hard: {
    ruleKey: 'workout_too_hard',
    triggeredBy: 'workout_difficulty',
    questionKey: 'workout_hard_reason',
    text: "What's making your workouts feel too difficult right now?",
    type: 'multiple_choice',
    options: ['Weights too heavy', 'Exercises too advanced', 'Low energy', 'Time pressure', 'Other'],
  },
  workout_too_easy: {
    ruleKey: 'workout_too_easy',
    triggeredBy: 'workout_difficulty',
    questionKey: 'workout_easy_preference',
    text: 'What would make your workouts more challenging?',
    type: 'multiple_choice',
    options: ['Heavier weights', 'More reps or sets', 'Harder exercises', 'More frequent training', 'Other'],
  },
  nutrition_hard: {
    ruleKey: 'nutrition_hard',
    triggeredBy: 'nutrition_adherence',
    questionKey: 'nutrition_hard_reason',
    text: "What made your nutrition plan hardest to follow?",
    type: 'multiple_choice',
    options: ['Hunger', 'Food preferences', 'Cost', 'Preparation time', 'Schedule', 'Social events', 'Other'],
  },
}
