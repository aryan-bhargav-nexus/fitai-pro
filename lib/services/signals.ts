import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import { emitMemberEvent } from './events'
import { SIGNAL_TYPES, isKnownSignalType, type SignalType, type SignalSeverity, type RuleResult } from '@/lib/signals/types'
import type { CheckinRow } from '@/lib/signals/rules/checkinStreakRule'
import { evaluateRecoveryConcern } from '@/lib/signals/rules/recoveryConcern'
import { evaluateHighSoreness } from '@/lib/signals/rules/highSoreness'
import { evaluateLowEnergy } from '@/lib/signals/rules/lowEnergy'
import { evaluateWorkoutTooDifficult } from '@/lib/signals/rules/workoutTooDifficult'
import { evaluateWorkoutTooEasy } from '@/lib/signals/rules/workoutTooEasy'
import { evaluateNutritionAdherenceLow } from '@/lib/signals/rules/nutritionAdherence'
import { evaluateAttendanceInactive } from '@/lib/signals/rules/attendanceInactive'
import { evaluateAttendanceDeclining } from '@/lib/signals/rules/attendanceDeclining'
import { evaluateBcaOverdue } from '@/lib/signals/rules/bcaOverdue'
import { evaluateWorkoutAdherenceDeclining } from '@/lib/signals/rules/workoutAdherenceDeclining'
import { evaluatePositiveConsistency } from '@/lib/signals/rules/positiveConsistency'
import { evaluatePlanGenerationFailed } from '@/lib/signals/rules/planGenerationFailed'
import { CONSISTENCY_CHECKIN_WINDOW, DECLINE_WINDOW_DAYS, CONSISTENCY_ATTENDANCE_WINDOW_DAYS, WORKOUT_DECLINE_WINDOW_DAYS } from '@/lib/signals/config'

// member_signals is derived intelligence, never a source of truth. Every
// field it reads comes from profiles/member_state/weekly_checkins/
// attendance_logs/inbody_reports — this service performs zero Gemini calls
// and reads no AI-generated content to make a detection decision.

interface SignalRow {
  id: string
  signal_type: string
  severity: SignalSeverity
  status: string
  detection_count: number
}

interface EvaluationContext {
  lifecycleStatus: string
  recentCheckins: CheckinRow[]
  lastApprovedCheckInAt: string | null
  planGeneratedAt: string | null
  recentAttendanceCount: number // last DECLINE_WINDOW_DAYS days
  previousAttendanceCount: number // the DECLINE_WINDOW_DAYS days before that
  consistencyAttendanceCount: number // last CONSISTENCY_ATTENDANCE_WINDOW_DAYS days
  recentCompletedWorkoutCount: number // last WORKOUT_DECLINE_WINDOW_DAYS days
  previousCompletedWorkoutCount: number // the WORKOUT_DECLINE_WINDOW_DAYS days before that
  latestInbodyReportId: string | null
  latestInbodyDate: string | null
  currentPlanHasDays: boolean | null
  activeSignalsByType: Map<string, SignalRow>
}

function runRule(signalType: SignalType, ctx: EvaluationContext): RuleResult {
  switch (signalType) {
    case 'recovery.concern': return evaluateRecoveryConcern(ctx.recentCheckins)
    case 'soreness.high': return evaluateHighSoreness(ctx.recentCheckins)
    case 'energy.low': return evaluateLowEnergy(ctx.recentCheckins)
    case 'workout.too_difficult': return evaluateWorkoutTooDifficult(ctx.recentCheckins)
    case 'workout.too_easy': return evaluateWorkoutTooEasy(ctx.recentCheckins)
    case 'nutrition.adherence_low': return evaluateNutritionAdherenceLow(ctx.recentCheckins)
    case 'attendance.inactive':
      return evaluateAttendanceInactive({
        lifecycleStatus: ctx.lifecycleStatus,
        lastApprovedCheckInAt: ctx.lastApprovedCheckInAt,
        planGeneratedAt: ctx.planGeneratedAt,
      })
    case 'attendance.declining':
      return evaluateAttendanceDeclining({
        lifecycleStatus: ctx.lifecycleStatus,
        recentCount: ctx.recentAttendanceCount,
        previousCount: ctx.previousAttendanceCount,
      })
    case 'bca.reassessment_overdue':
      return evaluateBcaOverdue({
        lifecycleStatus: ctx.lifecycleStatus,
        latestInbodyReportId: ctx.latestInbodyReportId,
        latestInbodyDate: ctx.latestInbodyDate,
      })
    case 'workout.adherence_declining':
      return evaluateWorkoutAdherenceDeclining({
        lifecycleStatus: ctx.lifecycleStatus,
        recentCompletedCount: ctx.recentCompletedWorkoutCount,
        previousCompletedCount: ctx.previousCompletedWorkoutCount,
      })
    case 'plan.generation_failed':
      return evaluatePlanGenerationFailed({ currentPlanHasDays: ctx.currentPlanHasDays })
    case 'consistency.positive': {
      const hasActiveHighNegative = Array.from(ctx.activeSignalsByType.values()).some(
        s => s.signal_type !== 'consistency.positive' && s.severity === 'high',
      )
      return evaluatePositiveConsistency({
        recentCheckins: ctx.recentCheckins,
        attendanceCountInWindow: ctx.consistencyAttendanceCount,
        hasActiveHighNegativeSignal: hasActiveHighNegative,
      })
    }
  }
}

async function replaceEvidence(
  supabase: SupabaseClient,
  signalId: string,
  memberId: string,
  gymId: string | null,
  evidence: RuleResult['evidence'],
) {
  // Delete-then-insert: evidence always reflects the CURRENT evaluation,
  // never accumulates across repeated re-confirmations of the same signal.
  await supabase.from('member_signal_evidence').delete().eq('signal_id', signalId)
  if (evidence.length === 0) return
  await supabase.from('member_signal_evidence').insert(
    evidence.map(e => ({
      signal_id: signalId,
      member_id: memberId,
      gym_id: gymId,
      source_type: e.sourceType,
      source_id: e.sourceId,
      evidence_type: e.evidenceType,
      observed_at: e.observedAt,
      evidence_data: e.evidenceData,
    })),
  )
}

export type ReconcileOutcome = 'created' | 'updated' | 'unchanged' | 'resolved' | 'none'

async function reconcileSignal(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string | null,
  signalType: SignalType,
  result: RuleResult,
  existing: SignalRow | undefined,
): Promise<ReconcileOutcome> {
  const now = new Date().toISOString()

  if (!result.triggered) {
    if (!existing) return 'none'
    const { error } = await supabase
      .from('member_signals')
      .update({ status: 'resolved', resolved_at: now })
      .eq('id', existing.id)
    if (error) {
      await logError('signals:resolve', error.message, { severity: 'warning', memberId, context: { signalType } })
      return 'none'
    }
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'signal.resolved',
      memberId,
      gymId,
      payload: { signal_id: existing.id, signal_type: signalType },
      actorType: 'system',
      actorId: null,
      source: 'signal-detection',
    })
    if (!emitResult.ok) {
      await logError('signals:resolve-event', emitResult.error, { severity: 'warning', memberId, context: { signalType } })
    }
    return 'resolved'
  }

  if (!existing) {
    const { data: created, error } = await supabase
      .from('member_signals')
      .insert({
        member_id: memberId,
        gym_id: gymId,
        signal_type: signalType,
        severity: result.severity,
        status: 'active',
        confidence: result.confidence,
        metadata: result.metadata,
        detection_count: 1,
      })
      .select('id')
      .single()
    if (error || !created) {
      await logError('signals:create', error?.message || 'insert returned no row', { severity: 'error', memberId, context: { signalType } })
      return 'none'
    }
    await replaceEvidence(supabase, created.id, memberId, gymId, result.evidence)
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'signal.created',
      memberId,
      gymId,
      payload: { signal_id: created.id, signal_type: signalType, severity: result.severity! },
      actorType: 'system',
      actorId: null,
      source: 'signal-detection',
    })
    if (!emitResult.ok) {
      await logError('signals:create-event', emitResult.error, { severity: 'warning', memberId, context: { signalType } })
    }
    return 'created'
  }

  // Still active — refresh detection metadata and evidence; only emit an
  // event when the severity actually changed (never on a "still true, still
  // the same severity" re-confirmation).
  const severityChanged = existing.severity !== result.severity
  const { error } = await supabase
    .from('member_signals')
    .update({
      severity: result.severity,
      confidence: result.confidence,
      metadata: result.metadata,
      last_detected_at: now,
      detection_count: existing.detection_count + 1,
    })
    .eq('id', existing.id)
  if (error) {
    await logError('signals:update', error.message, { severity: 'warning', memberId, context: { signalType } })
    return 'none'
  }
  await replaceEvidence(supabase, existing.id, memberId, gymId, result.evidence)

  if (!severityChanged) return 'unchanged'

  const emitResult = await emitMemberEvent(supabase, {
    eventType: 'signal.updated',
    memberId,
    gymId,
    payload: { signal_id: existing.id, signal_type: signalType, previous_severity: existing.severity, new_severity: result.severity! },
    actorType: 'system',
    actorId: null,
    source: 'signal-detection',
    // Explicit, not the registry default (which is intentionally null for
    // this event type — see lib/events/registry.ts) — keyed on the
    // reconciliation timestamp so a later, genuinely separate transition
    // through the same severity pair is never mistaken for a duplicate.
    idempotencyKey: `signal.updated:${existing.id}:${now}`,
  })
  if (!emitResult.ok) {
    await logError('signals:update-event', emitResult.error, { severity: 'warning', memberId, context: { signalType } })
  }
  return 'updated'
}

export interface EvaluateSignalsResult {
  ok: boolean
  outcomes: Partial<Record<SignalType, ReconcileOutcome>>
}

/**
 * Evaluates the given signal types (defaults to all 10) for one member.
 * Fetches shared inputs ONCE regardless of how many signal types are
 * requested — evaluating all 10 costs the same handful of queries as
 * evaluating 1. Deterministic, idempotent, zero AI calls.
 */
export async function evaluateMemberSignals(
  supabase: SupabaseClient,
  memberId: string,
  signalTypes: SignalType[] = [...SIGNAL_TYPES],
): Promise<EvaluateSignalsResult> {
  const [profileRes, stateRes] = await Promise.all([
    supabase.from('profiles').select('id, role, gym_id').eq('id', memberId).maybeSingle(),
    supabase.from('member_state').select('lifecycle_status, last_plan_generated_at').eq('member_id', memberId).maybeSingle(),
  ])

  if (profileRes.error || !profileRes.data) {
    await logError('signals:evaluate', 'Member profile not found', { severity: 'warning', memberId })
    return { ok: false, outcomes: {} }
  }
  if (profileRes.data.role !== 'member') {
    // Signals only apply to the member journey, same scoping decision as member_state.
    return { ok: true, outcomes: {} }
  }
  const gymId: string | null = profileRes.data.gym_id
  const lifecycleStatus: string = stateRes.data?.lifecycle_status ?? 'onboarding'
  const planGeneratedAt: string | null = stateRes.data?.last_plan_generated_at ?? null

  const now = new Date()
  const recentCutoff = new Date(now.getTime() - DECLINE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const previousCutoff = new Date(now.getTime() - 2 * DECLINE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const consistencyCutoff = new Date(now.getTime() - CONSISTENCY_ATTENDANCE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  // Independent constant from attendance's (currently the same 14 days,
  // but never assumed to be — see lib/signals/config.ts's comment).
  const workoutRecentCutoff = new Date(now.getTime() - WORKOUT_DECLINE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const workoutPreviousCutoff = new Date(now.getTime() - 2 * WORKOUT_DECLINE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()

  const [checkinsRes, lastAttendanceRes, windowAttendanceRes, inbodyRes, activeSignalsRes, windowWorkoutsRes, currentPlanRes] = await Promise.all([
    supabase
      .from('weekly_checkins')
      .select('id, completed_at, energy_score, recovery_score, soreness_score, workout_difficulty_raw, workout_difficulty_score, nutrition_adherence_score, nutrition_adherence_raw')
      .eq('member_id', memberId)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(CONSISTENCY_CHECKIN_WINDOW),
    supabase
      .from('attendance_logs')
      .select('check_in_at')
      .eq('member_id', memberId)
      .eq('status', 'approved')
      .order('check_in_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('attendance_logs')
      .select('check_in_at')
      .eq('member_id', memberId)
      .eq('status', 'approved')
      .gte('check_in_at', previousCutoff),
    supabase
      .from('inbody_reports')
      .select('id, created_at')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('member_signals')
      .select('id, signal_type, severity, status, detection_count')
      .eq('member_id', memberId)
      .eq('status', 'active'),
    supabase
      .from('workout_sessions')
      .select('started_at')
      .eq('member_id', memberId)
      .eq('status', 'completed')
      .gte('started_at', workoutPreviousCutoff),
    supabase
      .from('plans')
      .select('workout_plan')
      .eq('member_id', memberId)
      .eq('is_current', true)
      .maybeSingle(),
  ])

  const recentCheckins = (checkinsRes.data as CheckinRow[] | null) ?? []
  const windowAttendance = (windowAttendanceRes.data as { check_in_at: string }[] | null) ?? []
  const recentAttendanceCount = windowAttendance.filter(a => a.check_in_at >= recentCutoff).length
  const previousAttendanceCount = windowAttendance.filter(a => a.check_in_at < recentCutoff).length
  const consistencyAttendanceCount = windowAttendance.filter(a => a.check_in_at >= consistencyCutoff).length

  const activeSignalsByType = new Map<string, SignalRow>()
  for (const row of (activeSignalsRes.data as SignalRow[] | null) ?? []) activeSignalsByType.set(row.signal_type, row)

  const windowWorkouts = (windowWorkoutsRes.data as { started_at: string }[] | null) ?? []
  const recentCompletedWorkoutCount = windowWorkouts.filter(w => w.started_at >= workoutRecentCutoff).length
  const previousCompletedWorkoutCount = windowWorkouts.filter(w => w.started_at < workoutRecentCutoff).length

  // null = no current plan row yet. Otherwise: a legacy free-text plan
  // (JSON.parse fails) or any real generated plan (days.length >= 1) both
  // count as "has days" — only the literal FALLBACK_WORKOUT shell
  // (valid JSON, `days: []`) reads as false.
  const currentPlanRow = (currentPlanRes.data as { workout_plan: string } | null) ?? null
  let currentPlanHasDays: boolean | null = null
  if (currentPlanRow) {
    try {
      const parsedPlan = JSON.parse(currentPlanRow.workout_plan)
      currentPlanHasDays = !(Array.isArray(parsedPlan?.days) && parsedPlan.days.length === 0)
    } catch {
      currentPlanHasDays = true
    }
  }

  const ctx: EvaluationContext = {
    lifecycleStatus,
    recentCheckins,
    lastApprovedCheckInAt: (lastAttendanceRes.data as { check_in_at: string } | null)?.check_in_at ?? null,
    planGeneratedAt,
    recentAttendanceCount,
    previousAttendanceCount,
    consistencyAttendanceCount,
    recentCompletedWorkoutCount,
    previousCompletedWorkoutCount,
    latestInbodyReportId: (inbodyRes.data as { id: string; created_at: string } | null)?.id ?? null,
    latestInbodyDate: (inbodyRes.data as { id: string; created_at: string } | null)?.created_at ?? null,
    currentPlanHasDays,
    activeSignalsByType,
  }

  const outcomes: Partial<Record<SignalType, ReconcileOutcome>> = {}
  for (const signalType of signalTypes) {
    if (!isKnownSignalType(signalType)) continue
    const result = runRule(signalType, ctx)
    const existing = activeSignalsByType.get(signalType)
    outcomes[signalType] = await reconcileSignal(supabase, memberId, gymId, signalType, result, existing)
  }

  return { ok: true, outcomes }
}

/** Re-evaluates every Phase 3 signal type for one member — the rebuild entry point. */
export async function rebuildMemberSignals(supabase: SupabaseClient, memberId: string): Promise<EvaluateSignalsResult> {
  return evaluateMemberSignals(supabase, memberId, [...SIGNAL_TYPES])
}
