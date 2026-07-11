import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { logError } from '@/lib/error-logger'
import { applyEventToMemberState, rebuildMemberState } from '@/lib/services/memberState'

const PLAN_1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const PLAN_2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const VER_1 = 'cccccccc-cccc-cccc-cccc-cccccccccccc'

describe('applyEventToMemberState', () => {
  let db: FakeDB
  beforeEach(() => { db = { member_state: [] }; vi.clearAllMocks() })

  it('initializes member_state on the fly for a member with no existing row', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const result = await applyEventToMemberState(supabase as any, {
      id: 'e1', member_id: 'member-1', gym_id: 'gym-1', event_type: 'member.created', event_data: {}, occurred_at: '2026-01-01T00:00:00Z',
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.onboarding_stage).toBe('created')
      expect(result.state.state_version).toBe(1)
      expect(result.state.last_event_id).toBe('e1')
    }
  })

  it('a real state-affecting change increments state_version', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    await applyEventToMemberState(supabase as any, { id: 'e1', member_id: 'member-1', gym_id: 'gym-1', event_type: 'member.created', event_data: {}, occurred_at: '2026-01-01T00:00:00Z' })
    const result = await applyEventToMemberState(supabase as any, {
      id: 'e2', member_id: 'member-1', gym_id: 'gym-1', event_type: 'profile.completed',
      event_data: { profile_updated_at: '2026-01-02T00:00:00Z' }, occurred_at: '2026-01-02T00:00:00Z',
    })
    expect(result.ok && result.changed).toBe(true)
    if (result.ok) {
      expect(result.state.onboarding_stage).toBe('profile_completed')
      expect(result.state.state_version).toBe(2)
      expect(result.state.last_event_id).toBe('e2')
    }
  })

  it('a no-op event (plan.edited) does not bump state_version but does update last_event_at', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    await applyEventToMemberState(supabase as any, { id: 'e1', member_id: 'member-1', gym_id: 'gym-1', event_type: 'member.created', event_data: {}, occurred_at: '2026-01-01T00:00:00Z' })
    const result = await applyEventToMemberState(supabase as any, {
      id: 'e2', member_id: 'member-1', gym_id: 'gym-1', event_type: 'plan.edited',
      event_data: { plan_id: PLAN_1, previous_version_id: null, new_version_id: VER_1, change_source: 'trainer' },
      occurred_at: '2026-01-02T00:00:00Z',
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.changed).toBe(false)
      expect(result.state.state_version).toBe(1) // unchanged
      expect(result.state.last_event_id).toBe('e2') // still tracked as the most recent considered event
      expect(result.state.last_event_at).toBe('2026-01-02T00:00:00Z')
    }
  })

  it('skips an out-of-order (stale) event entirely, without touching state', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    await applyEventToMemberState(supabase as any, { id: 'e1', member_id: 'member-1', gym_id: 'gym-1', event_type: 'plan.generated', event_data: { plan_id: PLAN_2, plan_version_id: null, generation_source: 'onboarding' }, occurred_at: '2026-03-01T00:00:00Z' })
    const before = db.member_state[0]
    const result = await applyEventToMemberState(supabase as any, {
      // A late-arriving profile.completed event that actually happened BEFORE the plan.generated above.
      id: 'e0', member_id: 'member-1', gym_id: 'gym-1', event_type: 'profile.completed',
      event_data: { profile_updated_at: '2026-01-02T00:00:00Z' }, occurred_at: '2026-01-15T00:00:00Z',
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.skipped).toBe(true)
      expect(result.state.last_event_id).toBe(before.last_event_id) // untouched
      expect(result.state.state_version).toBe(before.state_version) // untouched
    }
  })

  it('surfaces (does not swallow) a database failure while applying an event', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    await applyEventToMemberState(supabase as any, { id: 'e1', member_id: 'member-1', gym_id: 'gym-1', event_type: 'member.created', event_data: {}, occurred_at: '2026-01-01T00:00:00Z' })

    const failing = makeFakeSupabase(db, {
      uniqueKeys: { member_state: 'member_id' },
      failOn: { table: 'member_state', op: 'update', error: { message: 'write conflict' } },
    })
    const result = await applyEventToMemberState(failing as any, {
      id: 'e2', member_id: 'member-1', gym_id: 'gym-1', event_type: 'profile.completed',
      event_data: { profile_updated_at: '2026-01-02T00:00:00Z' }, occurred_at: '2026-01-02T00:00:00Z',
    })
    expect(result.ok).toBe(false)
    expect(logError).toHaveBeenCalled()
  })
})

describe('rebuildMemberState', () => {
  let db: FakeDB
  beforeEach(() => { db = { profiles: [], plans: [], inbody_reports: [], attendance_logs: [], member_events: [], member_state: [], weekly_checkins: [] }; vi.clearAllMocks() })

  it('returns a fresh created/onboarding state for a brand-new member with no activity', async () => {
    db.profiles.push({ id: 'member-1', role: 'member', gym_id: 'gym-1', primary_goal: null, training_experience: null, days_available: null, onboarding_complete: false })
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const result = await rebuildMemberState(supabase as any, 'member-1')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.onboarding_stage).toBe('created')
      expect(result.state.lifecycle_status).toBe('onboarding')
      expect(result.state.current_plan_id).toBeNull()
      expect(result.state.latest_inbody_id).toBeNull()
      expect(result.state.state_version).toBe(1)
    }
  })

  it('reconstructs full progress deterministically from source tables', async () => {
    db.profiles.push({ id: 'member-2', role: 'member', gym_id: 'gym-1', primary_goal: 'fat_loss', training_experience: 'beginner', days_available: 4, onboarding_complete: true })
    db.plans.push({ id: 'plan-9', member_id: 'member-2', is_current: true, generated_at: '2026-02-01T00:00:00Z' })
    db.inbody_reports.push({ id: 'ib-1', member_id: 'member-2', created_at: '2026-01-20T00:00:00Z' })
    db.attendance_logs.push({ member_id: 'member-2', status: 'approved', check_in_at: '2026-02-05T09:00:00Z' })

    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const result = await rebuildMemberState(supabase as any, 'member-2')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.onboarding_stage).toBe('plan_generated')
      expect(result.state.lifecycle_status).toBe('active')
      expect(result.state.current_plan_id).toBe('plan-9')
      expect(result.state.latest_inbody_id).toBe('ib-1')
      expect(result.state.last_active_at).toBe('2026-02-05T09:00:00Z')
      expect(result.state.last_plan_generated_at).toBe('2026-02-01T00:00:00Z')
    }
  })

  it('restores feedback state (last_checkin_at, next_checkin_due_at, recent_feedback) from the latest completed weekly_checkins row', async () => {
    db.profiles.push({ id: 'member-5', role: 'member', gym_id: 'gym-1', primary_goal: 'fat_loss', training_experience: 'beginner', days_available: 4, onboarding_complete: true })
    db.plans.push({ id: 'plan-5', member_id: 'member-5', is_current: true, generated_at: '2026-01-01T00:00:00Z' })
    // An in-progress (not yet completed) check-in must be ignored by rebuild.
    db.weekly_checkins.push({ id: 'chk-in-progress', member_id: 'member-5', completed_at: null })
    db.weekly_checkins.push({
      id: 'chk-1', member_id: 'member-5', completed_at: '2026-02-10T09:00:00Z',
      energy_score: 75, recovery_score: 50, soreness_score: 25, workout_difficulty_score: 100, nutrition_adherence_score: 60,
    })

    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const result = await rebuildMemberState(supabase as any, 'member-5')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.last_checkin_at).toBe('2026-02-10T09:00:00Z')
      expect(result.state.next_checkin_due_at).toBe('2026-02-17T09:00:00.000Z')
      expect(result.state.recent_feedback).toEqual({
        checkin_id: 'chk-1', energy: 75, recovery: 50, soreness: 25, workout_difficulty: 100, nutrition_adherence: 60,
      })
    }
  })

  it('leaves feedback state null for a member with no completed check-ins yet', async () => {
    db.profiles.push({ id: 'member-6', role: 'member', gym_id: 'gym-1', primary_goal: null, training_experience: null, days_available: null, onboarding_complete: false })
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const result = await rebuildMemberState(supabase as any, 'member-6')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.last_checkin_at).toBeNull()
      expect(result.state.recent_feedback).toBeNull()
    }
  })

  it('is idempotent — repeated rebuilds of unchanged source data yield unchanged derived fields', async () => {
    db.profiles.push({ id: 'member-3', role: 'member', gym_id: 'gym-1', primary_goal: 'strength', training_experience: 'advanced', days_available: 5, onboarding_complete: false })
    db.inbody_reports.push({ id: 'ib-2', member_id: 'member-3', created_at: '2026-01-10T00:00:00Z' })

    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const first = await rebuildMemberState(supabase as any, 'member-3')
    const second = await rebuildMemberState(supabase as any, 'member-3')
    expect(first.ok && second.ok).toBe(true)
    if (first.ok && second.ok) {
      const { state_version: v1, updated_at: _u1, ...fields1 } = first.state
      const { state_version: v2, updated_at: _u2, ...fields2 } = second.state
      expect(fields2).toEqual(fields1) // every derived field is stable across reruns
      expect(v2).toBe(v1 + 1) // state_version legitimately advances each time a rebuild runs
    }
  })

  it('preserves a manually-archived lifecycle_status rather than deriving it', async () => {
    db.profiles.push({ id: 'member-4', role: 'member', gym_id: 'gym-1', primary_goal: null, training_experience: null, days_available: null, onboarding_complete: true })
    db.member_state.push({ member_id: 'member-4', gym_id: 'gym-1', onboarding_stage: 'active', lifecycle_status: 'archived', state_version: 3, current_plan_id: null, latest_inbody_id: null, last_active_at: null, last_plan_generated_at: null, last_event_id: null, last_event_at: null })

    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_state: 'member_id' } })
    const result = await rebuildMemberState(supabase as any, 'member-4')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.lifecycle_status).toBe('archived')
  })

  it('rejects rebuilding a non-member-role profile (gym staff have no onboarding/plan journey)', async () => {
    db.profiles.push({ id: 'owner-1', role: 'gym_owner', gym_id: 'gym-1' })
    const supabase = makeFakeSupabase(db)
    const result = await rebuildMemberState(supabase as any, 'owner-1')
    expect(result.ok).toBe(false)
  })

  it('handles a missing member profile without throwing', async () => {
    const supabase = makeFakeSupabase(db)
    const result = await rebuildMemberState(supabase as any, 'does-not-exist')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/not found/i)
  })
})
