import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { logError } from '@/lib/error-logger'
import { emitMemberEvent } from '@/lib/services/events'

describe('emitMemberEvent', () => {
  let db: FakeDB
  beforeEach(() => { db = { member_events: [] }; vi.clearAllMocks() })

  const PLAN_1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  const PLAN_2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
  const VER_1 = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
  const VER_2 = 'dddddddd-dddd-dddd-dddd-dddddddddddd'

  const validInput = {
    eventType: 'plan.generated' as const,
    memberId: 'member-1',
    gymId: 'gym-1',
    payload: { plan_id: PLAN_1, plan_version_id: VER_1, generation_source: 'onboarding' as const },
    actorType: 'ai' as const,
    source: 'plan-generation' as const,
  }

  it('accepts a valid event and stores it', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key' } })
    const result = await emitMemberEvent(supabase as any, validInput)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.duplicate).toBe(false)
      expect(result.event!.event_type).toBe('plan.generated')
      expect(result.event!.member_id).toBe('member-1')
      expect(result.event!.idempotency_key).toBe(`plan.generated:${PLAN_1}`)
    }
    expect(db.member_events).toHaveLength(1)
  })

  it('rejects an unknown event type', async () => {
    const supabase = makeFakeSupabase(db)
    const result = await emitMemberEvent(supabase as any, { ...validInput, eventType: 'workout.completed' as any })
    expect(result.ok).toBe(false)
    expect(logError).toHaveBeenCalled()
    expect(db.member_events).toHaveLength(0)
  })

  it('rejects a missing memberId', async () => {
    const supabase = makeFakeSupabase(db)
    const result = await emitMemberEvent(supabase as any, { ...validInput, memberId: '' })
    expect(result.ok).toBe(false)
    expect(db.member_events).toHaveLength(0)
  })

  it('rejects an unknown source', async () => {
    const supabase = makeFakeSupabase(db)
    const result = await emitMemberEvent(supabase as any, { ...validInput, source: 'random-string' as any })
    expect(result.ok).toBe(false)
    expect(db.member_events).toHaveLength(0)
  })

  it('rejects an invalid payload and does not write a row', async () => {
    const supabase = makeFakeSupabase(db)
    const result = await emitMemberEvent(supabase as any, { ...validInput, payload: { plan_id: 'not-a-uuid' } as any })
    expect(result.ok).toBe(false)
    expect(logError).toHaveBeenCalled()
    expect(db.member_events).toHaveLength(0)
  })

  it('treats a duplicate idempotency key as idempotent success, not an error', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key' } })
    const first = await emitMemberEvent(supabase as any, validInput)
    const second = await emitMemberEvent(supabase as any, validInput)

    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true)
    if (second.ok) expect(second.duplicate).toBe(true)
    expect(db.member_events).toHaveLength(1) // only one row ever stored
    // Duplicate suppression must not be reported as a genuine error.
    expect(logError).not.toHaveBeenCalled()
  })

  it('does not collide two legitimately separate events', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key' } })
    const a = await emitMemberEvent(supabase as any, validInput)
    const b = await emitMemberEvent(supabase as any, {
      ...validInput,
      payload: { plan_id: PLAN_2, plan_version_id: VER_2, generation_source: 'onboarding' as const },
    })
    expect(a.ok && !a.duplicate).toBe(true)
    expect(b.ok && !b.duplicate).toBe(true)
    expect(db.member_events).toHaveLength(2)
  })

  it('surfaces a genuine database failure rather than swallowing it', async () => {
    const supabase = makeFakeSupabase(db, {
      failOn: { table: 'member_events', op: 'insert', error: { message: 'connection reset' } },
    })
    const result = await emitMemberEvent(supabase as any, validInput)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('connection reset')
    expect(logError).toHaveBeenCalledWith('events:emit', 'connection reset', expect.objectContaining({ severity: 'error' }))
  })
})
