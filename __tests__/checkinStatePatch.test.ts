import { describe, it, expect } from 'vitest'
import { computeStatePatch, type MemberStateRow, type RecentFeedback } from '@/lib/services/memberState'

function baseState(overrides: Partial<MemberStateRow> = {}): MemberStateRow {
  return {
    member_id: 'member-1',
    gym_id: 'gym-1',
    onboarding_stage: 'active',
    lifecycle_status: 'active',
    current_plan_id: 'plan-1',
    latest_inbody_id: null,
    last_active_at: null,
    last_plan_generated_at: '2026-05-01T00:00:00Z',
    last_checkin_at: null,
    next_checkin_due_at: '2026-05-08T00:00:00Z',
    recent_feedback: null,
    state_version: 4,
    last_event_id: null,
    last_event_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

const CHECKIN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'

describe('computeStatePatch — Phase 2 check-in events', () => {
  it('checkin.started is a metadata-only touch, same as plan.edited', () => {
    const patch = computeStatePatch(baseState(), {
      id: 'e1', member_id: 'member-1', event_type: 'checkin.started',
      event_data: { weekly_checkin_id: CHECKIN_ID }, occurred_at: '2026-05-08T09:00:00Z',
    })
    expect(patch).toEqual({})
  })

  it('checkin.completed without the recentFeedback context cannot compute a patch and returns null', () => {
    const patch = computeStatePatch(baseState(), {
      id: 'e2', member_id: 'member-1', event_type: 'checkin.completed',
      event_data: { weekly_checkin_id: CHECKIN_ID }, occurred_at: '2026-05-08T09:05:00Z',
    })
    expect(patch).toBeNull()
  })

  it('checkin.completed with matching recentFeedback sets last_checkin_at, next_checkin_due_at (+7d), and recent_feedback', () => {
    const feedback: RecentFeedback = {
      checkin_id: CHECKIN_ID, energy: 80, recovery: 60, soreness: 100, workout_difficulty: 100, nutrition_adherence: 40,
    }
    const patch = computeStatePatch(
      baseState(),
      { id: 'e3', member_id: 'member-1', event_type: 'checkin.completed', event_data: { weekly_checkin_id: CHECKIN_ID }, occurred_at: '2026-05-08T09:05:00Z' },
      { recentFeedback: feedback },
    )
    expect(patch).toEqual({
      last_checkin_at: '2026-05-08T09:05:00Z',
      next_checkin_due_at: '2026-05-15T09:05:00.000Z',
      recent_feedback: feedback,
    })
  })

  it('checkin.completed rejects mismatched feedback (a different checkin_id than the event references)', () => {
    const feedback: RecentFeedback = {
      checkin_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', // different id
      energy: 80, recovery: 60, soreness: 100, workout_difficulty: 100, nutrition_adherence: 40,
    }
    const patch = computeStatePatch(
      baseState(),
      { id: 'e4', member_id: 'member-1', event_type: 'checkin.completed', event_data: { weekly_checkin_id: CHECKIN_ID }, occurred_at: '2026-05-08T09:05:00Z' },
      { recentFeedback: feedback },
    )
    expect(patch).toBeNull()
  })
})
