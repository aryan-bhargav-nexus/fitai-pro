import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { evaluateMemberSignals, rebuildMemberSignals } from '@/lib/services/signals'

function fakeOpts() {
  return {
    uniqueKeys: {
      member_events: 'idempotency_key',
      // Mirrors the real migration's partial unique index: unique on
      // (member_id, signal_type) only WHERE status = 'active', so a
      // resolved signal never blocks a later, genuinely new active one.
      member_signals: { columns: ['member_id', 'signal_type'], where: { status: 'active' } },
    },
  }
}

function poorRecoveryCheckin(id: string, daysAgo: number, recoveryScore: number) {
  return { id, member_id: 'member-1', completed_at: new Date(Date.now() - daysAgo * 86400000).toISOString(), recovery_score: recoveryScore, energy_score: 90, soreness_score: 90, workout_difficulty_raw: 3, nutrition_adherence_score: 90 }
}

describe('evaluateMemberSignals — lifecycle', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [{ id: 'member-1', role: 'member', gym_id: 'gym-1' }],
      member_state: [{ member_id: 'member-1', lifecycle_status: 'active', last_plan_generated_at: new Date(Date.now() - 60 * 86400000).toISOString() }],
      weekly_checkins: [],
      attendance_logs: [],
      inbody_reports: [],
      member_signals: [],
      member_signal_evidence: [],
      member_events: [],
    }
  })

  it('rule false — no check-ins at all — creates no signal', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    expect(result.ok).toBe(true)
    expect(result.outcomes['recovery.concern']).toBe('none')
    expect(db.member_signals).toHaveLength(0)
  })

  it('rule becomes true — creates exactly one active signal with evidence and emits signal.created', async () => {
    db.weekly_checkins.push(poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), { ...poorRecoveryCheckin('c3', 14, 90) })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    expect(result.outcomes['recovery.concern']).toBe('created')
    expect(db.member_signals).toHaveLength(1)
    expect(db.member_signals[0].status).toBe('active')
    expect(db.member_signals[0].severity).toBe('medium')
    expect(db.member_signal_evidence.length).toBeGreaterThan(0)
    const createdEvents = db.member_events.filter(e => e.event_type === 'signal.created')
    expect(createdEvents).toHaveLength(1)
  })

  it('re-evaluating with an unchanged result does not create a duplicate signal, does not duplicate evidence, and does not emit a second event', async () => {
    db.weekly_checkins.push(poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), poorRecoveryCheckin('c3', 14, 90))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    const evidenceCountAfterFirst = db.member_signal_evidence.length

    const second = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    expect(second.outcomes['recovery.concern']).toBe('unchanged')
    expect(db.member_signals).toHaveLength(1) // still exactly one
    expect(db.member_signal_evidence.length).toBe(evidenceCountAfterFirst) // not accumulated
    expect(db.member_events.filter(e => e.event_type === 'signal.created')).toHaveLength(1) // only the first
    expect(db.member_events.filter(e => e.event_type === 'signal.updated')).toHaveLength(0)
    // detection_count still legitimately advances — it's a re-confirmation, not a no-op query.
    expect(db.member_signals[0].detection_count).toBe(2)
  })

  it('severity increasing updates the SAME row (not a new one) and emits signal.updated', async () => {
    db.weekly_checkins.push(poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), poorRecoveryCheckin('c3', 14, 90))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    const originalId = db.member_signals[0].id

    // Now all 3 are poor -> should escalate to high.
    db.weekly_checkins[2] = poorRecoveryCheckin('c3', 14, 0)
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])

    expect(result.outcomes['recovery.concern']).toBe('updated')
    expect(db.member_signals).toHaveLength(1)
    expect(db.member_signals[0].id).toBe(originalId)
    expect(db.member_signals[0].severity).toBe('high')
    const updateEvents = db.member_events.filter(e => e.event_type === 'signal.updated')
    expect(updateEvents).toHaveLength(1)
    expect((updateEvents[0].event_data as any).previous_severity).toBe('medium')
    expect((updateEvents[0].event_data as any).new_severity).toBe('high')
  })

  it('rule becoming false resolves the signal and emits signal.resolved', async () => {
    db.weekly_checkins.push(poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), poorRecoveryCheckin('c3', 14, 90))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])

    // Recovery improves across the board.
    db.weekly_checkins = [poorRecoveryCheckin('c1', 0, 90), poorRecoveryCheckin('c2', 7, 90), poorRecoveryCheckin('c3', 14, 90)]
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])

    expect(result.outcomes['recovery.concern']).toBe('resolved')
    expect(db.member_signals).toHaveLength(1)
    expect(db.member_signals[0].status).toBe('resolved')
    expect(db.member_signals[0].resolved_at).toBeTruthy()
    expect(db.member_events.filter(e => e.event_type === 'signal.resolved')).toHaveLength(1)
  })

  it('a condition recurring after resolution creates a NEW signal instance and preserves the resolved one', async () => {
    db.weekly_checkins = [poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), poorRecoveryCheckin('c3', 14, 90)]
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    const firstSignalId = db.member_signals[0].id

    // Resolve it.
    db.weekly_checkins = [poorRecoveryCheckin('c1', 0, 90), poorRecoveryCheckin('c2', 7, 90), poorRecoveryCheckin('c3', 14, 90)]
    await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    expect(db.member_signals.find(s => s.id === firstSignalId)?.status).toBe('resolved')

    // Recurs later.
    db.weekly_checkins = [poorRecoveryCheckin('c4', 0, 0), poorRecoveryCheckin('c5', 7, 0), poorRecoveryCheckin('c6', 14, 90)]
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])

    expect(result.outcomes['recovery.concern']).toBe('created')
    expect(db.member_signals).toHaveLength(2) // old resolved + new active
    const newActive = db.member_signals.find(s => s.status === 'active')
    expect(newActive?.id).not.toBe(firstSignalId)
    expect(db.member_signals.find(s => s.id === firstSignalId)?.status).toBe('resolved') // untouched
  })

  it('rows created always carry the member\'s correct gym_id — never spoofable, always server-resolved', async () => {
    db.weekly_checkins = [poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), poorRecoveryCheckin('c3', 14, 90)]
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    expect(db.member_signals[0].gym_id).toBe('gym-1')
    expect(db.member_signal_evidence.every(e => e.gym_id === 'gym-1' && e.member_id === 'member-1')).toBe(true)
  })

  it('does nothing for a non-member-role profile (gym owners/trainers have no signal journey)', async () => {
    db.profiles[0].role = 'gym_owner'
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['recovery.concern'])
    expect(result.ok).toBe(true)
    expect(Object.keys(result.outcomes)).toHaveLength(0)
  })

  it('handles a missing profile without throwing', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'does-not-exist', ['recovery.concern'])
    expect(result.ok).toBe(false)
  })

  it('rebuildMemberSignals evaluates all 12 signal types deterministically with zero AI calls', async () => {
    db.weekly_checkins = [poorRecoveryCheckin('c1', 0, 0), poorRecoveryCheckin('c2', 7, 0), poorRecoveryCheckin('c3', 14, 90)]
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await rebuildMemberSignals(supabase as any, 'member-1')
    expect(result.ok).toBe(true)
    expect(Object.keys(result.outcomes)).toHaveLength(12) // Session 3 added plan.generation_failed
    expect(result.outcomes['recovery.concern']).toBe('created')
  })
})

describe('evaluateMemberSignals — plan.generation_failed (Session 3, Part 4)', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [{ id: 'member-1', role: 'member', gym_id: 'gym-1' }],
      member_state: [{ member_id: 'member-1', lifecycle_status: 'onboarding', last_plan_generated_at: null }],
      weekly_checkins: [],
      attendance_logs: [],
      inbody_reports: [],
      member_signals: [],
      member_signal_evidence: [],
      member_events: [],
      plans: [],
    }
  })

  it('no current plan row at all — never triggers (nothing generated yet is a different concern)', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['plan.generation_failed'])
    expect(result.outcomes['plan.generation_failed']).toBe('none')
    expect(db.member_signals).toHaveLength(0)
  })

  it('a current plan with real training days never triggers', async () => {
    db.plans.push({ member_id: 'member-1', is_current: true, workout_plan: JSON.stringify({ format: 'gym_v1', days: [{ day: 'Day 1' }] }) })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['plan.generation_failed'])
    expect(result.outcomes['plan.generation_failed']).toBe('none')
  })

  it('a legacy free-text (non-JSON) plan never triggers — unparseable text is real content, not the fallback shell', async () => {
    db.plans.push({ member_id: 'member-1', is_current: true, workout_plan: '## Your Personalised Plan\n\nDay 1: Push...' })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['plan.generation_failed'])
    expect(result.outcomes['plan.generation_failed']).toBe('none')
  })

  it('a current plan whose workout_plan is the FALLBACK_WORKOUT shell (empty days array) triggers a HIGH signal', async () => {
    db.plans.push({ member_id: 'member-1', is_current: true, workout_plan: JSON.stringify({ plan_name: 'Your Personalised Plan', days: [] }) })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['plan.generation_failed'])
    expect(result.outcomes['plan.generation_failed']).toBe('created')
    expect(db.member_signals).toHaveLength(1)
    expect(db.member_signals[0].severity).toBe('high')
  })

  it('resolves itself once a real plan replaces the fallback shell', async () => {
    db.plans.push({ member_id: 'member-1', is_current: true, workout_plan: JSON.stringify({ days: [] }) })
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberSignals(supabase as any, 'member-1', ['plan.generation_failed'])
    expect(db.member_signals.find(s => s.status === 'active')).toBeTruthy()

    // A real regeneration replaces the current plan row's content.
    db.plans[0].workout_plan = JSON.stringify({ format: 'gym_v1', days: [{ day: 'Day 1' }] })
    const result = await evaluateMemberSignals(supabase as any, 'member-1', ['plan.generation_failed'])
    expect(result.outcomes['plan.generation_failed']).toBe('resolved')
    expect(db.member_signals.find(s => s.status === 'active')).toBeFalsy()
  })
})
