import { describe, it, expect } from 'vitest'
import { computeStatePatch, type MemberStateRow } from '@/lib/services/memberState'

function baseState(overrides: Partial<MemberStateRow> = {}): MemberStateRow {
  return {
    member_id: 'member-1',
    gym_id: 'gym-1',
    onboarding_stage: 'created',
    lifecycle_status: 'onboarding',
    current_plan_id: null,
    latest_inbody_id: null,
    last_active_at: null,
    last_plan_generated_at: null,
    last_checkin_at: null,
    next_checkin_due_at: null,
    recent_feedback: null,
    state_version: 1,
    last_event_id: null,
    last_event_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('computeStatePatch — deterministic event-to-state mappings', () => {
  it('member.created on no existing state sets created/onboarding', () => {
    const patch = computeStatePatch(null, { id: 'e1', member_id: 'member-1', event_type: 'member.created', event_data: { creation_method: 'signup_individual' }, occurred_at: '2026-01-01T00:00:00Z' })
    expect(patch).toEqual({ onboarding_stage: 'created', lifecycle_status: 'onboarding' })
  })

  it('member.created preserves an already-archived lifecycle_status', () => {
    const patch = computeStatePatch(baseState({ lifecycle_status: 'archived' }), { id: 'e1', member_id: 'member-1', event_type: 'member.created', event_data: {}, occurred_at: '2026-01-01T00:00:00Z' })
    expect(patch?.lifecycle_status).toBe('archived')
  })

  it('profile.completed advances onboarding_stage from created', () => {
    const patch = computeStatePatch(baseState({ onboarding_stage: 'created' }), {
      id: 'e2', member_id: 'member-1', event_type: 'profile.completed',
      event_data: { profile_updated_at: '2026-01-02T00:00:00Z' }, occurred_at: '2026-01-02T00:00:00Z',
    })
    expect(patch).toEqual({ onboarding_stage: 'profile_completed' })
  })

  it('profile.completed is monotonic — does not regress a member who is already active', () => {
    const patch = computeStatePatch(baseState({ onboarding_stage: 'active' }), {
      id: 'e3', member_id: 'member-1', event_type: 'profile.completed',
      event_data: { profile_updated_at: '2026-06-01T00:00:00Z' }, occurred_at: '2026-06-01T00:00:00Z',
    })
    // A re-onboarding / rescan submission must not move an active member backwards.
    expect(patch).toEqual({ onboarding_stage: 'active' })
  })

  it('bca.uploaded advances onboarding_stage', () => {
    const patch = computeStatePatch(baseState({ onboarding_stage: 'profile_completed' }), {
      id: 'e4', member_id: 'member-1', event_type: 'bca.uploaded', event_data: { storage_path: 'inbody/x-1.jpg' }, occurred_at: '2026-01-03T00:00:00Z',
    })
    expect(patch).toEqual({ onboarding_stage: 'bca_uploaded' })
  })

  it('bca.processed advances onboarding_stage and sets latest_inbody_id', () => {
    const patch = computeStatePatch(baseState({ onboarding_stage: 'bca_uploaded' }), {
      id: 'e5', member_id: 'member-1', event_type: 'bca.processed',
      event_data: { inbody_report_id: '11111111-1111-1111-1111-111111111111' }, occurred_at: '2026-01-03T00:05:00Z',
    })
    expect(patch).toEqual({ onboarding_stage: 'bca_processed', latest_inbody_id: '11111111-1111-1111-1111-111111111111' })
  })

  it('bca.processed with an invalid payload returns null (no state effect) rather than throwing', () => {
    const patch = computeStatePatch(baseState(), {
      id: 'e6', member_id: 'member-1', event_type: 'bca.processed', event_data: { wrong_field: 'x' }, occurred_at: '2026-01-03T00:05:00Z',
    })
    expect(patch).toBeNull()
  })

  const PLAN_1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  const PLAN_2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
  const VER_1 = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
  const VER_2 = 'dddddddd-dddd-dddd-dddd-dddddddddddd'
  const LOG_1 = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'

  it('plan.generated sets current_plan_id, last_plan_generated_at, advances stage, and activates lifecycle', () => {
    const patch = computeStatePatch(baseState({ onboarding_stage: 'bca_processed', lifecycle_status: 'onboarding' }), {
      id: 'e7', member_id: 'member-1', event_type: 'plan.generated',
      event_data: { plan_id: PLAN_1, plan_version_id: VER_1, generation_source: 'onboarding' },
      occurred_at: '2026-01-03T00:10:00Z',
    })
    expect(patch).toEqual({
      onboarding_stage: 'plan_generated',
      lifecycle_status: 'active',
      current_plan_id: PLAN_1,
      last_plan_generated_at: '2026-01-03T00:10:00Z',
    })
  })

  it('plan.generated does not reactivate an archived member', () => {
    const patch = computeStatePatch(baseState({ lifecycle_status: 'archived' }), {
      id: 'e8', member_id: 'member-1', event_type: 'plan.generated',
      event_data: { plan_id: PLAN_2, plan_version_id: null, generation_source: 'profile_update' },
      occurred_at: '2026-02-01T00:00:00Z',
    })
    expect(patch?.lifecycle_status).toBe('archived')
  })

  it('plan.edited is a metadata-only touch — no field changes (the edited plan id never moves)', () => {
    const patch = computeStatePatch(baseState({ current_plan_id: PLAN_1 }), {
      id: 'e9', member_id: 'member-1', event_type: 'plan.edited',
      event_data: { plan_id: PLAN_1, previous_version_id: VER_1, new_version_id: VER_2, change_source: 'trainer' },
      occurred_at: '2026-01-04T00:00:00Z',
    })
    expect(patch).toEqual({})
  })

  it('attendance.checked_in sets last_active_at and activates lifecycle', () => {
    const patch = computeStatePatch(baseState({ lifecycle_status: 'onboarding' }), {
      id: 'e10', member_id: 'member-1', event_type: 'attendance.checked_in',
      event_data: { attendance_log_id: LOG_1, check_in_date: '2026-01-05', method: 'request' },
      occurred_at: '2026-01-05T08:00:00Z',
    })
    expect(patch).toEqual({ last_active_at: '2026-01-05', lifecycle_status: 'active' })
  })

  it('an unknown event type returns null', () => {
    const patch = computeStatePatch(baseState(), {
      id: 'e11', member_id: 'member-1', event_type: 'workout.completed', event_data: {}, occurred_at: '2026-01-06T00:00:00Z',
    })
    expect(patch).toBeNull()
  })
})
