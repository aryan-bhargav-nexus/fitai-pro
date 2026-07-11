import { FOLLOWUP_QUESTIONS, type FollowUpQuestion, type FollowUpRuleKey } from './questions'

// Deterministic follow-up rules engine. No Gemini. Pure, typed, independent
// of the UI — imported by both the client (for an instant, no-roundtrip
// question flow) and the server completion route (to re-derive which
// follow-ups SHOULD have fired, as an integrity check on submitted answers).

export const MAX_FOLLOWUPS = 2

export interface CoreAnswers {
  energy: number
  recovery: number
  soreness: number
  workout_difficulty: number
  nutrition_adherence: number
}

// Priority order when more rules match than MAX_FOLLOWUPS allows — keeps
// the check-in short even for a member having a rough week on every metric.
const RULE_PRIORITY: FollowUpRuleKey[] = [
  'low_energy', 'poor_recovery', 'high_soreness', 'workout_too_hard', 'workout_too_easy', 'nutrition_hard',
]

function matchedRules(answers: CoreAnswers): FollowUpRuleKey[] {
  const matched: FollowUpRuleKey[] = []
  if (answers.energy === 1) matched.push('low_energy')
  if (answers.recovery === 1) matched.push('poor_recovery')
  if (answers.soreness === 5) matched.push('high_soreness')
  if (answers.workout_difficulty === 1) matched.push('workout_too_hard')
  if (answers.workout_difficulty === 5) matched.push('workout_too_easy')
  if (answers.nutrition_adherence === 1) matched.push('nutrition_hard')
  return matched
}

/** Which follow-up questions should be asked for this set of core answers, capped at MAX_FOLLOWUPS. */
export function determineFollowups(answers: CoreAnswers): FollowUpQuestion[] {
  const matched = matchedRules(answers)
  const ordered = RULE_PRIORITY.filter(key => matched.includes(key))
  return ordered.slice(0, MAX_FOLLOWUPS).map(key => FOLLOWUP_QUESTIONS[key])
}

/** True if `ruleKey` is one a server should accept an answer for, given these core answers. */
export function isFollowupExpected(answers: CoreAnswers, ruleKey: FollowUpRuleKey): boolean {
  return determineFollowups(answers).some(q => q.ruleKey === ruleKey)
}
