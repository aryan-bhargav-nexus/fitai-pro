import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import {
  BcaProcessedPayload,
  PlanGeneratedPayload,
  AttendanceCheckedInPayload,
} from '@/lib/events/types'
import type { MemberEventType } from '@/lib/events/types'

// member_state is a DERIVED, REBUILDABLE cache — never a source of truth.
// See docs/architecture/events-and-state.md for the full source-of-truth matrix.

export type OnboardingStage = 'created' | 'profile_completed' | 'bca_uploaded' | 'bca_processed' | 'plan_generated' | 'active'
export type LifecycleStatus = 'onboarding' | 'active' | 'inactive' | 'archived'

// Ordered so a later event can never move onboarding_stage backwards (e.g. a
// profile re-submitted after the member is already 'active' must not regress
// them to 'profile_completed').
const STAGE_ORDER: OnboardingStage[] = ['created', 'profile_completed', 'bca_uploaded', 'bca_processed', 'plan_generated', 'active']

function laterStage(a: OnboardingStage, b: OnboardingStage): OnboardingStage {
  return STAGE_ORDER.indexOf(a) >= STAGE_ORDER.indexOf(b) ? a : b
}

export interface MemberStateRow {
  member_id: string
  gym_id: string | null
  onboarding_stage: OnboardingStage
  lifecycle_status: LifecycleStatus
  current_plan_id: string | null
  latest_inbody_id: string | null
  last_active_at: string | null
  last_plan_generated_at: string | null
  state_version: number
  last_event_id: string | null
  last_event_at: string | null
  created_at: string
  updated_at: string
}

export type StateResult =
  | { ok: true; state: MemberStateRow }
  | { ok: false; error: string }

interface EventLike {
  id: string
  member_id: string
  event_type: MemberEventType | string
  event_data: unknown
  occurred_at: string
}

/**
 * Pure, deterministic, side-effect-free. Given the member's current state
 * (or null if none exists yet) and an event, returns ONLY the fields that
 * should change — never the whole row. An empty object means "this event is
 * valid but doesn't change any state field" (e.g. plan.edited), which is
 * distinct from an event type this function doesn't know about (returns
 * null). No AI, no I/O — safe to unit test directly.
 */
export function computeStatePatch(
  current: MemberStateRow | null,
  event: EventLike,
): Partial<MemberStateRow> | null {
  const currentStage = current?.onboarding_stage ?? 'created'
  const currentLifecycle = current?.lifecycle_status ?? 'onboarding'
  // Once archived, only a future (out-of-scope) reactivation flow should move
  // a member out of that status — no Phase 1 event does so.
  const bumpToActive = (): LifecycleStatus => (currentLifecycle === 'archived' ? 'archived' : 'active')

  switch (event.event_type as MemberEventType) {
    case 'member.created':
      return { onboarding_stage: laterStage(currentStage, 'created'), lifecycle_status: currentLifecycle === 'archived' ? 'archived' : 'onboarding' }

    case 'profile.completed':
      return { onboarding_stage: laterStage(currentStage, 'profile_completed') }

    case 'bca.uploaded':
      return { onboarding_stage: laterStage(currentStage, 'bca_uploaded') }

    case 'bca.processed': {
      const parsed = BcaProcessedPayload.safeParse(event.event_data)
      if (!parsed.success) return null
      return {
        onboarding_stage: laterStage(currentStage, 'bca_processed'),
        latest_inbody_id: parsed.data.inbody_report_id,
      }
    }

    case 'plan.generated': {
      const parsed = PlanGeneratedPayload.safeParse(event.event_data)
      if (!parsed.success) return null
      return {
        onboarding_stage: laterStage(currentStage, 'plan_generated'),
        lifecycle_status: bumpToActive(),
        current_plan_id: parsed.data.plan_id,
        last_plan_generated_at: event.occurred_at,
      }
    }

    case 'plan.edited':
      // Deliberately a metadata-only touch: the edited plan's id never
      // changes (edits happen in place), so current_plan_id is already
      // correct and no field needs to move.
      return {}

    case 'attendance.checked_in': {
      const parsed = AttendanceCheckedInPayload.safeParse(event.event_data)
      if (!parsed.success) return null
      return {
        last_active_at: parsed.data.check_in_date,
        lifecycle_status: bumpToActive(),
      }
    }

    default:
      return null
  }
}

export async function getMemberState(supabase: SupabaseClient, memberId: string): Promise<MemberStateRow | null> {
  const { data } = await supabase.from('member_state').select('*').eq('member_id', memberId).maybeSingle()
  return (data as MemberStateRow | null) ?? null
}

export async function initializeMemberState(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string | null,
): Promise<StateResult> {
  const { data, error } = await supabase
    .from('member_state')
    .insert({ member_id: memberId, gym_id: gymId, onboarding_stage: 'created', lifecycle_status: 'onboarding', state_version: 1 })
    .select()
    .single()

  if (!error) return { ok: true, state: data as MemberStateRow }

  if (error.code === '23505') {
    const existing = await getMemberState(supabase, memberId)
    if (existing) return { ok: true, state: existing }
    await logError('member-state:initialize', 'Insert conflicted but no existing row found', { severity: 'error', context: { memberId } })
    return { ok: false, error: 'Could not initialize or read member_state' }
  }

  await logError('member-state:initialize', error.message, { severity: 'error', context: { memberId, gymId } })
  return { ok: false, error: error.message }
}

/**
 * Applies one event to the member's state: idempotent-safe (no-op field
 * diffs don't bump state_version), out-of-order-safe (an event older than
 * the state's last_event_at is skipped entirely, never partially applied),
 * and self-healing (initializes state on the fly if it doesn't exist yet).
 */
export async function applyEventToMemberState(
  supabase: SupabaseClient,
  event: EventLike & { gym_id: string | null },
): Promise<StateResult & { skipped?: boolean; changed?: boolean }> {
  let current = await getMemberState(supabase, event.member_id)
  if (!current) {
    const init = await initializeMemberState(supabase, event.member_id, event.gym_id)
    if (!init.ok) return init
    current = init.state
  }

  if (current.last_event_at && new Date(event.occurred_at).getTime() < new Date(current.last_event_at).getTime()) {
    return { ok: true, state: current, skipped: true, changed: false }
  }

  const patch = computeStatePatch(current, event)
  if (patch === null) {
    // Not a Phase 1 state-affecting event type (or an unparseable payload
    // for one that normally is) — the event itself is still recorded in
    // member_events by the caller; there's simply nothing for state to do.
    return { ok: true, state: current, skipped: true, changed: false }
  }

  const actualChanges: Partial<MemberStateRow> = {}
  for (const [key, value] of Object.entries(patch)) {
    if (current[key as keyof MemberStateRow] !== value) {
      ;(actualChanges as Record<string, unknown>)[key] = value
    }
  }

  const hasChanges = Object.keys(actualChanges).length > 0
  const update: Record<string, unknown> = {
    ...actualChanges,
    last_event_id: event.id,
    last_event_at: event.occurred_at,
  }
  if (hasChanges) update.state_version = current.state_version + 1

  const { data, error } = await supabase
    .from('member_state')
    .update(update)
    .eq('member_id', event.member_id)
    .select()
    .single()

  if (error) {
    await logError('member-state:apply-event', error.message, {
      severity: 'warning',
      context: { memberId: event.member_id, eventType: event.event_type, eventId: event.id },
    })
    return { ok: false, error: error.message }
  }

  return { ok: true, state: data as MemberStateRow, skipped: false, changed: hasChanges }
}

/**
 * Deterministically reconstructs member_state from source-of-truth tables
 * only (profiles, plans.is_current, inbody_reports, attendance_logs) — never
 * from Gemini, never from member_events content. member_events is consulted
 * ONLY to stamp last_event_id/last_event_at (freshness metadata), not to
 * derive any field value. Mirrors the one-time SQL backfill in
 * supabase/phase5-events-state.sql — keep the two in sync if these rules
 * ever change.
 */
export async function rebuildMemberState(supabase: SupabaseClient, memberId: string): Promise<StateResult> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, gym_id, primary_goal, training_experience, days_available, onboarding_complete')
    .eq('id', memberId)
    .maybeSingle()

  if (profileError) {
    await logError('member-state:rebuild', profileError.message, { severity: 'error', context: { memberId } })
    return { ok: false, error: profileError.message }
  }
  if (!profile) return { ok: false, error: 'Member profile not found' }
  if (profile.role !== 'member') {
    return { ok: false, error: 'member_state only applies to member-role profiles' }
  }

  const [existing, planRes, inbodyRes, attendanceRes, lastEventRes] = await Promise.all([
    getMemberState(supabase, memberId),
    supabase.from('plans').select('id, generated_at').eq('member_id', memberId).eq('is_current', true).maybeSingle(),
    supabase.from('inbody_reports').select('id').eq('member_id', memberId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from('attendance_logs')
      .select('check_in_at')
      .eq('member_id', memberId)
      .eq('status', 'approved')
      .order('check_in_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('member_events')
      .select('id, occurred_at')
      .eq('member_id', memberId)
      .order('occurred_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const currentPlan = planRes.data as { id: string; generated_at: string } | null
  const latestInbody = inbodyRes.data as { id: string } | null
  const lastAttendance = attendanceRes.data as { check_in_at: string } | null
  const lastEvent = lastEventRes.data as { id: string; occurred_at: string } | null

  let onboardingStage: OnboardingStage = 'created'
  if (currentPlan) onboardingStage = 'plan_generated'
  else if (latestInbody) onboardingStage = 'bca_processed'
  else if (profile.primary_goal && profile.training_experience && profile.days_available) onboardingStage = 'profile_completed'

  // Preserve a manually-set 'archived' status — rebuild never derives it (no
  // Phase 1 source table tracks archival) and must not silently clear it.
  const lifecycleStatus: LifecycleStatus =
    existing?.lifecycle_status === 'archived' ? 'archived' : profile.onboarding_complete ? 'active' : 'onboarding'

  const nextVersion = (existing?.state_version ?? 0) + 1

  const { data, error } = await supabase
    .from('member_state')
    .upsert(
      {
        member_id: memberId,
        gym_id: profile.gym_id,
        onboarding_stage: onboardingStage,
        lifecycle_status: lifecycleStatus,
        current_plan_id: currentPlan?.id ?? null,
        latest_inbody_id: latestInbody?.id ?? null,
        last_active_at: lastAttendance?.check_in_at ?? null,
        last_plan_generated_at: currentPlan?.generated_at ?? null,
        state_version: nextVersion,
        last_event_id: lastEvent?.id ?? null,
        last_event_at: lastEvent?.occurred_at ?? null,
      },
      { onConflict: 'member_id' },
    )
    .select()
    .single()

  if (error) {
    await logError('member-state:rebuild', error.message, { severity: 'error', context: { memberId } })
    return { ok: false, error: error.message }
  }

  return { ok: true, state: data as MemberStateRow }
}
