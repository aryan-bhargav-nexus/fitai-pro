import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { purgeOldChatMessages, retentionCutoffIso, CHAT_RETENTION_MONTHS } from '@/lib/services/retention'

describe('retentionCutoffIso', () => {
  it('computes exactly N months back in UTC', () => {
    const now = new Date('2026-07-12T10:00:00Z')
    expect(retentionCutoffIso(now, 12)).toBe('2025-07-12T10:00:00.000Z')
  })
})

describe('purgeOldChatMessages', () => {
  let db: FakeDB
  beforeEach(() => { db = { chat_messages: [], member_events: [], plans: [], member_state: [] } })

  it('deletes only messages older than the cutoff, leaving recent ones intact', async () => {
    const now = new Date('2026-07-12T00:00:00Z')
    const old = retentionCutoffIso(now, CHAT_RETENTION_MONTHS + 1) // well past the cutoff
    const recent = retentionCutoffIso(now, 1) // well within the cutoff
    db.chat_messages.push(
      { id: 'm1', member_id: 'member-1', created_at: old },
      { id: 'm2', member_id: 'member-1', created_at: recent },
    )
    const supabase = makeFakeSupabase(db)
    const result = await purgeOldChatMessages(supabase as any, CHAT_RETENTION_MONTHS, now)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.deletedCount).toBe(1)
    expect(db.chat_messages.map(m => m.id)).toEqual(['m2'])
  })

  it('is a no-op (not an error) when nothing is old enough to delete', async () => {
    db.chat_messages.push({ id: 'm1', member_id: 'member-1', created_at: new Date().toISOString() })
    const supabase = makeFakeSupabase(db)
    const result = await purgeOldChatMessages(supabase as any)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.deletedCount).toBe(0)
    expect(db.chat_messages).toHaveLength(1)
  })

  it('never touches other tables', async () => {
    db.member_events.push({ id: 'e1', member_id: 'member-1', occurred_at: '2020-01-01T00:00:00Z' })
    db.plans.push({ id: 'p1', member_id: 'member-1', generated_at: '2020-01-01T00:00:00Z' })
    const supabase = makeFakeSupabase(db)
    await purgeOldChatMessages(supabase as any)
    expect(db.member_events).toHaveLength(1)
    expect(db.plans).toHaveLength(1)
  })

  it('is idempotent — a second run finds nothing left to delete', async () => {
    db.chat_messages.push({ id: 'm1', member_id: 'member-1', created_at: '2020-01-01T00:00:00Z' })
    const supabase = makeFakeSupabase(db)
    const first = await purgeOldChatMessages(supabase as any)
    const second = await purgeOldChatMessages(supabase as any)
    expect(first.ok && first.deletedCount).toBe(1)
    expect(second.ok && second.deletedCount).toBe(0)
  })
})
