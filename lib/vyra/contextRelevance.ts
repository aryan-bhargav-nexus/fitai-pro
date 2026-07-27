// Phase 3C Part 3/4 — deterministic context-domain relevance selection. No
// extra LLM call: a keyword/activeContext mapping over the message text,
// which works identically for both products since Gym never runs intent
// classification at all (Phase 3B Part 10) and therefore can't rely on an
// `intent` value the way Individual can. `intent`, when available
// (Individual only, already computed by the existing classify call), only
// REFINES the keyword-based floor — it never narrows below it, so an
// imperfect keyword guess is never made worse by trusting intent alone.
//
// On genuine ambiguity this errs toward including more, not less — a
// slightly larger prompt is a far smaller cost than VYRA answering as if it
// didn't know something it actually has on file.

export type VyraContextDomain =
  | 'profile' | 'goals' | 'workout_plan' | 'nutrition_plan' | 'body_composition'
  | 'training_history' | 'active_workout' | 'active_exercise' | 'recovery' | 'attendance' | 'durable_memory'

// Always included — cheap, foundational identity facts every answer may
// reasonably draw on.
const ALWAYS_INCLUDED: VyraContextDomain[] = ['profile', 'goals']

const KEYWORD_DOMAINS: { domains: VyraContextDomain[]; keywords: string[] }[] = [
  {
    domains: ['workout_plan', 'training_history'],
    keywords: [
      'workout', 'exercise', 'training', 'lift', 'lifting', 'sets', 'reps', 'gym session', 'split',
      'stronger', 'strength', 'progress', 'pr ', 'personal record', 'volume', 'squat', 'bench', 'deadlift',
      'push day', 'pull day', 'leg day', 'cardio',
    ],
  },
  {
    domains: ['nutrition_plan'],
    keywords: [
      'eat', 'food', 'meal', 'diet', 'protein', 'carb', 'carbs', 'fat', 'calorie', 'calories', 'nutrition',
      'breakfast', 'lunch', 'dinner', 'snack', 'macros', 'hungry', 'supplement',
    ],
  },
  {
    domains: ['body_composition'],
    keywords: [
      'weight', 'body fat', 'muscle mass', 'bca', 'inbody', 'scan', 'body composition', 'bmi', 'bmr',
      'visceral fat', 'lean mass',
    ],
  },
  {
    domains: ['training_history', 'attendance', 'recovery'],
    keywords: [
      'how often', 'consistent', 'consistency', 'missed', 'attendance', 'adherence', 'streak', 'frequency',
      'check-in', 'checkin', 'sore', 'recovery', 'rest day', 'fatigue',
    ],
  },
  {
    domains: ['durable_memory'],
    keywords: [
      'remember', 'prefer', 'preference', 'allergic', 'allergy', "can't do", 'cant do', "don't have",
      'dont have', 'schedule', 'usually train',
    ],
  },
]

export interface SelectRelevantDomainsInput {
  message: string
  hasActiveContext: boolean
  /** Optional — only Individual has a classified intent by the time the
   *  streamed-answer context is built (Phase 3B). */
  intent?: string
}

export function selectRelevantDomains(input: SelectRelevantDomainsInput): Set<VyraContextDomain> {
  const domains = new Set<VyraContextDomain>(ALWAYS_INCLUDED)
  const lower = input.message.toLowerCase()

  let matchedAny = false
  for (const { domains: matchDomains, keywords } of KEYWORD_DOMAINS) {
    if (keywords.some(kw => lower.includes(kw))) {
      matchDomains.forEach(d => domains.add(d))
      matchedAny = true
    }
  }

  if (input.hasActiveContext) {
    domains.add('active_workout')
    domains.add('active_exercise')
    // An active workout is meaningless without knowing what's prescribed.
    domains.add('workout_plan')
  }

  // No keyword matched anything specific and there's no active workout to
  // anchor the question — an ambiguous/general question defaults to a
  // generous set rather than risk under-informing VYRA.
  if (!matchedAny && !input.hasActiveContext) {
    domains.add('workout_plan')
    domains.add('training_history')
    domains.add('nutrition_plan')
  }

  // `intent`, when available, only ADDS — never removes what the keyword
  // pass already decided was relevant.
  if (input.intent === 'workout_modification' || input.intent === 'schedule_change') {
    domains.add('workout_plan')
    domains.add('training_history')
  }
  if (input.intent === 'nutrition_modification') {
    domains.add('nutrition_plan')
  }
  if (input.intent === 'durable_preference') {
    domains.add('durable_memory')
  }
  if (input.intent === 'plan_explanation') {
    domains.add('workout_plan')
  }

  return domains
}
