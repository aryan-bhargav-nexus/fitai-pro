// Vytal Individual — adaptive check-in question bank (Phase 4, Part 15).
// Nine domains, one lightweight question each. Selection logic
// (checkinEligibility.ts) picks which single question to ask — this file
// only defines what the possible questions are.

export type CheckinDomain =
  | 'recovery' | 'sleep' | 'training_adherence' | 'nutrition_adherence'
  | 'session_difficulty' | 'fatigue' | 'schedule' | 'enjoyment' | 'equipment'

export interface CheckinQuestion {
  domain: CheckinDomain
  questionId: string
  text: string
  type: 'scale_1_5' | 'yes_no' | 'short_text'
}

export const CHECKIN_QUESTIONS: Record<CheckinDomain, CheckinQuestion> = {
  recovery: { domain: 'recovery', questionId: 'recovery_v1', text: 'How recovered do you feel today?', type: 'scale_1_5' },
  sleep: { domain: 'sleep', questionId: 'sleep_v1', text: 'How was your sleep last night?', type: 'scale_1_5' },
  training_adherence: { domain: 'training_adherence', questionId: 'training_adherence_v1', text: 'How closely have you followed your training plan this week?', type: 'scale_1_5' },
  nutrition_adherence: { domain: 'nutrition_adherence', questionId: 'nutrition_adherence_v1', text: 'How closely have you followed your nutrition plan this week?', type: 'scale_1_5' },
  session_difficulty: { domain: 'session_difficulty', questionId: 'session_difficulty_v1', text: 'How did your last workout feel?', type: 'scale_1_5' },
  fatigue: { domain: 'fatigue', questionId: 'fatigue_v1', text: 'Are you feeling more fatigued than usual?', type: 'scale_1_5' },
  schedule: { domain: 'schedule', questionId: 'schedule_v1', text: 'Has your schedule changed this week?', type: 'yes_no' },
  enjoyment: { domain: 'enjoyment', questionId: 'enjoyment_v1', text: 'Are you enjoying your current training?', type: 'scale_1_5' },
  equipment: { domain: 'equipment', questionId: 'equipment_v1', text: 'Has your available equipment changed?', type: 'yes_no' },
}

/** Normalizes a raw response to a 0-100 score where meaningful; null for types with no natural scale. */
export function normalizeCheckinResponse(question: CheckinQuestion, response: string): number | null {
  if (question.type === 'scale_1_5') {
    const raw = parseInt(response, 10)
    if (Number.isNaN(raw) || raw < 1 || raw > 5) return null
    return Math.round(((raw - 1) / 4) * 100)
  }
  if (question.type === 'yes_no') {
    return null // structural, not a magnitude — nothing to normalize
  }
  return null
}
