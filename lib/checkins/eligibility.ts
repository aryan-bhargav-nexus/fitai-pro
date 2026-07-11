// Deterministic, pure rolling-7-day eligibility. All timestamps are UTC
// ISO strings compared as instants — no local-timezone ambiguity, matching
// the existing attendance_logs UTC convention.

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export interface EligibilityInput {
  /** member_state.last_plan_generated_at — a member with no plan yet has no journey to check in on. */
  lastPlanGeneratedAt: string | null
  /** member_state.last_checkin_at — null until their first completed check-in. */
  lastCheckinAt: string | null
  now?: Date
}

export interface EligibilityResult {
  eligible: boolean
  /** When they'll first ever become eligible (only set pre-first-check-in). */
  firstEligibleAt: string | null
  /** The next due date given their current anchor — always set once they have a plan. */
  nextDueAt: string | null
}

export function computeEligibility(input: EligibilityInput): EligibilityResult {
  if (!input.lastPlanGeneratedAt) {
    // No plan generated yet — no meaningful week of experience to assess.
    return { eligible: false, firstEligibleAt: null, nextDueAt: null }
  }

  const now = input.now ?? new Date()
  const anchor = input.lastCheckinAt ?? input.lastPlanGeneratedAt
  const dueAt = new Date(new Date(anchor).getTime() + SEVEN_DAYS_MS)

  return {
    eligible: now.getTime() >= dueAt.getTime(),
    firstEligibleAt: input.lastCheckinAt ? null : dueAt.toISOString(),
    nextDueAt: dueAt.toISOString(),
  }
}
