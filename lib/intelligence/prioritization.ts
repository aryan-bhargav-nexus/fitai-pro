// Pure, deterministic prioritization logic — no I/O, no randomness, no
// Gemini. Same input always produces the same output. All thresholds/
// weights live in ./config.ts; nothing here reads a bare number.

import type { SignalType } from '@/lib/signals/types'
import type { SignalSummary, MemberSignalGroup, RecommendedAction, WorkflowStatus } from './types'
import type { PriorityLevel } from './config'
import {
  SEVERITY_POINTS, SEVERITY_RANK, MULTI_SIGNAL_BONUS_PER_EXTRA, MULTI_SIGNAL_BONUS_MAX_EXTRAS,
  NEW_SIGNAL_WINDOW_HOURS, NEW_SIGNAL_BONUS, ESCALATED_BONUS, UNREVIEWED_BONUS, ALREADY_HANDLED_PENALTY,
  PRIORITY_LEVEL_THRESHOLDS, NEGATIVE_SIGNAL_TYPE_ORDER, RECOMMENDED_ACTIONS, MAX_SECONDARY_ACTIONS,
} from './config'

export interface MemberScopedSignal extends SignalSummary {
  memberId: string
}

/** Groups a flat list of active signals into one entry per member. */
export function aggregateMemberSignals(signals: MemberScopedSignal[]): MemberSignalGroup[] {
  const map = new Map<string, SignalSummary[]>()
  for (const s of signals) {
    const arr = map.get(s.memberId)
    if (arr) arr.push(s)
    else map.set(s.memberId, [s])
  }
  return Array.from(map.entries()).map(([memberId, groupSignals]) => ({ memberId, signals: groupSignals }))
}

export interface PriorityInput {
  /** Active NEGATIVE signals only — never include consistency.positive here. */
  negativeSignals: SignalSummary[]
  workflowStatus: WorkflowStatus
  /** Whether the primary signal was just reset to unreviewed by a material escalation. */
  escalated: boolean
  now?: Date
}

/** Simple explainable additive score — never a black box. */
export function calculateMemberPriority(input: PriorityInput): number {
  if (input.negativeSignals.length === 0) return 0

  const highest = input.negativeSignals.reduce((max, s) =>
    SEVERITY_RANK[s.severity] > SEVERITY_RANK[max.severity] ? s : max)
  let score = SEVERITY_POINTS[highest.severity]

  const extraSignals = Math.min(input.negativeSignals.length - 1, MULTI_SIGNAL_BONUS_MAX_EXTRAS)
  score += extraSignals * MULTI_SIGNAL_BONUS_PER_EXTRA

  const now = input.now ?? new Date()
  const newWindowMs = NEW_SIGNAL_WINDOW_HOURS * 60 * 60 * 1000
  const hasNewSignal = input.negativeSignals.some(
    s => now.getTime() - new Date(s.firstDetectedAt).getTime() <= newWindowMs,
  )
  if (hasNewSignal) score += NEW_SIGNAL_BONUS

  if (input.escalated) score += ESCALATED_BONUS

  if (input.workflowStatus === 'unreviewed') score += UNREVIEWED_BONUS
  else if (input.workflowStatus === 'acknowledged' || input.workflowStatus === 'actioned') score += ALREADY_HANDLED_PENALTY
  // 'dismissed' members are filtered out upstream by the service before
  // scoring is ever attempted — no dismissed-specific case needed here.

  return Math.max(score, 0)
}

/** hasActiveNegative must be true to reach any non-positive level — callers
 *  only ask for a 'positive' level when a member has zero negative signals. */
export function determinePriorityLevel(score: number, hasActiveNegative: boolean): PriorityLevel {
  if (!hasActiveNegative) return 'positive'
  for (const t of PRIORITY_LEVEL_THRESHOLDS) {
    if (score >= t.minScore) return t.level
  }
  return 'low'
}

const typeOrderIndex = (t: SignalType): number => {
  const i = (NEGATIVE_SIGNAL_TYPE_ORDER as readonly string[]).indexOf(t)
  return i === -1 ? NEGATIVE_SIGNAL_TYPE_ORDER.length : i
}

/**
 * Part 9's exact tie-break order: highest severity -> most recently
 * escalated -> most recently detected -> stable type ordering.
 * `escalatedSignalIds` is the set of signal ids whose workflow status was
 * just reset to unreviewed this evaluation (see selectRecommendedActions'
 * sibling in lib/services/trainerIntelligence.ts for where that's computed).
 */
export function selectPrimarySignal(
  signals: SignalSummary[],
  escalatedSignalIds: ReadonlySet<string> = new Set(),
): SignalSummary | null {
  if (signals.length === 0) return null
  const sorted = [...signals].sort((a, b) => {
    const severityDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]
    if (severityDiff !== 0) return severityDiff

    const aEscalated = escalatedSignalIds.has(a.id) ? 1 : 0
    const bEscalated = escalatedSignalIds.has(b.id) ? 1 : 0
    if (aEscalated !== bEscalated) return bEscalated - aEscalated

    const recencyDiff = new Date(b.lastDetectedAt).getTime() - new Date(a.lastDetectedAt).getTime()
    if (recencyDiff !== 0) return recencyDiff

    return typeOrderIndex(a.signalType) - typeOrderIndex(b.signalType)
  })
  return sorted[0]
}

/** Max 1 primary + MAX_SECONDARY_ACTIONS secondary (Part 11). */
export function selectRecommendedActions(primary: SignalSummary, allNegativeSignals: SignalSummary[]): RecommendedAction[] {
  const primaryAction: RecommendedAction = { signalType: primary.signalType, text: RECOMMENDED_ACTIONS[primary.signalType] }

  const candidates = allNegativeSignals
    .filter(s => s.signalType !== primary.signalType)
    .sort((a, b) => {
      const severityDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]
      if (severityDiff !== 0) return severityDiff
      return typeOrderIndex(a.signalType) - typeOrderIndex(b.signalType)
    })

  const seen = new Set<SignalType>([primary.signalType])
  const secondary: RecommendedAction[] = []
  for (const s of candidates) {
    if (seen.has(s.signalType)) continue
    seen.add(s.signalType)
    secondary.push({ signalType: s.signalType, text: RECOMMENDED_ACTIONS[s.signalType] })
    if (secondary.length >= MAX_SECONDARY_ACTIONS) break
  }

  return [primaryAction, ...secondary]
}

/**
 * Deterministic, human-readable evidence sentences — reads only the small
 * classification numbers already stored in member_signals.metadata (Phase
 * 3), never raw JSON, never a database id, never Gemini.
 */
export function formatSignalEvidence(signal: SignalSummary): string {
  const m = signal.metadata ?? {}
  switch (signal.signalType) {
    case 'plan.generation_failed':
      return 'Automatic plan generation failed — this member currently has no active workout plan.'
    case 'recovery.concern':
      return `Poor recovery reported in ${m.poorCount} of the last ${m.windowSize} weekly check-ins.`
    case 'soreness.high':
      return `High soreness reported in ${m.poorCount} of the last ${m.windowSize} weekly check-ins.`
    case 'energy.low':
      return `Low energy reported in ${m.poorCount} of the last ${m.windowSize} weekly check-ins.`
    case 'workout.too_difficult':
      return `Workout reported as far too difficult in ${m.poorCount} of the last ${m.windowSize} weekly check-ins.`
    case 'workout.too_easy':
      return `Workout reported as too easy in ${m.poorCount} of the last ${m.windowSize} weekly check-ins.`
    case 'nutrition.adherence_low':
      return `Difficulty following the nutrition plan reported in ${m.poorCount} of the last ${m.windowSize} weekly check-ins.`
    case 'attendance.inactive':
      return `No approved attendance recorded for ${m.daysInactive} days.`
    case 'attendance.declining':
      return `Attendance decreased from ${m.previousCount} visits to ${m.recentCount} visits compared with the previous 14-day period.`
    case 'bca.reassessment_overdue':
      return `Last BCA assessment was ${m.daysSince} days ago.`
    case 'workout.adherence_declining':
      return `Completed workouts dropped from ${m.previousCount} to ${m.recentCount} compared with the previous 14-day period.`
    case 'consistency.positive':
      return `Strong, consistent check-ins and attendance over the last ${m.checkinsConsidered} weekly check-ins.`
    default:
      return 'Signal detected.'
  }
}
