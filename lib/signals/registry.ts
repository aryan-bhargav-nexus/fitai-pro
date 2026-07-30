import type { SignalType } from './types'

export interface SignalDefinition {
  description: string
  // Which member_event types should trigger a re-evaluation of this signal.
  // Used by the route-level wiring to decide which signal types to
  // evaluate after a given event, rather than re-evaluating all 10 on every
  // event of any kind.
  triggeredByEvents: string[]
}

export const SIGNAL_REGISTRY: Record<SignalType, SignalDefinition> = {
  'recovery.concern': {
    description: 'Member has reported poor recovery in at least 2 of their last 3 completed weekly check-ins.',
    triggeredByEvents: ['checkin.completed'],
  },
  'soreness.high': {
    description: 'Member has reported high/extreme soreness in at least 2 of their last 3 completed weekly check-ins.',
    triggeredByEvents: ['checkin.completed'],
  },
  'energy.low': {
    description: 'Member has reported low energy in at least 2 of their last 3 completed weekly check-ins.',
    triggeredByEvents: ['checkin.completed'],
  },
  'workout.too_difficult': {
    description: 'Member has repeatedly reported their workout as far too difficult.',
    triggeredByEvents: ['checkin.completed'],
  },
  'workout.too_easy': {
    description: 'Member has repeatedly reported their workout as too easy.',
    triggeredByEvents: ['checkin.completed'],
  },
  'nutrition.adherence_low': {
    description: 'Member has repeatedly reported difficulty following their nutrition plan.',
    triggeredByEvents: ['checkin.completed'],
  },
  'attendance.inactive': {
    description: 'An active member has had no approved gym attendance for 10+ consecutive days.',
    triggeredByEvents: ['attendance.checked_in'], // + periodic sweep, see app/api/cron/evaluate-signals
  },
  'attendance.declining': {
    description: 'An active member\'s attendance has materially declined over the last 14 days vs. the prior 14.',
    triggeredByEvents: ['attendance.checked_in'],
  },
  'bca.reassessment_overdue': {
    description: 'An active member is due or overdue for a new body-composition assessment (~30 day cadence).',
    triggeredByEvents: ['bca.processed'], // + periodic sweep
  },
  'workout.adherence_declining': {
    description: 'An active member\'s completed-workout count has materially declined over the last 14 days vs. the prior 14 — based on real logged workout_sessions, not self-report.',
    triggeredByEvents: ['workout.completed', 'workout.abandoned'],
  },
  'consistency.positive': {
    description: 'Member is showing genuinely strong, sustained consistency across check-ins, nutrition, workout fit and attendance, with no active high-severity concern.',
    triggeredByEvents: ['checkin.completed', 'attendance.checked_in'],
  },
  'plan.generation_failed': {
    description: 'Member\'s current plan has zero training days — AI generation failed and only the safe fallback shell was persisted.',
    triggeredByEvents: ['plan.generated'],
  },
}
