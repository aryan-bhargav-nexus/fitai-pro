import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { createDataRequest, listMemberDataRequests } from '@/lib/services/dataRequests'

describe('dataRequests', () => {
  let db: FakeDB
  const opts = { uniqueKeys: { member_data_requests: ['member_id', 'request_type'] as string[] } }
  // The real DB constraint is a PARTIAL unique index (only while status is
  // open) — this fake models the common case (no closed/reopened requests in
  // these tests) rather than the partial-index nuance itself, which the
  // service layer's own status-aware duplicate handling doesn't depend on.

  beforeEach(() => { db = { member_data_requests: [] } })

  it('creates a request for the caller\'s own account', async () => {
    const supabase = makeFakeSupabase(db, opts)
    const result = await createDataRequest(supabase as any, 'member-1', 'gym-1', 'correction', 'my age is wrong')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.request.member_id).toBe('member-1')
      expect(result.request.request_type).toBe('correction')
      expect(result.request.status).toBe('pending')
      expect(result.alreadyOpen).toBe(false)
    }
  })

  it('truncates an overlong member note rather than rejecting it', async () => {
    const supabase = makeFakeSupabase(db, opts)
    const longNote = 'x'.repeat(2000)
    const result = await createDataRequest(supabase as any, 'member-1', null, 'correction', longNote)
    expect(result.ok).toBe(true)
    if (result.ok) expect((result.request.member_note as string).length).toBe(1000)
  })

  it('a duplicate open request of the same type returns the existing one, not a new row', async () => {
    const supabase = makeFakeSupabase(db, opts)
    const first = await createDataRequest(supabase as any, 'member-1', null, 'deletion')
    const second = await createDataRequest(supabase as any, 'member-1', null, 'deletion')
    expect(first.ok && second.ok).toBe(true)
    if (first.ok && second.ok) {
      expect(second.alreadyOpen).toBe(true)
      expect(second.request.id).toBe(first.request.id)
    }
    expect(db.member_data_requests).toHaveLength(1)
  })

  it('different request types from the same member do not collide', async () => {
    const supabase = makeFakeSupabase(db, opts)
    await createDataRequest(supabase as any, 'member-1', null, 'correction')
    await createDataRequest(supabase as any, 'member-1', null, 'deletion')
    expect(db.member_data_requests).toHaveLength(2)
  })

  it('rejects a missing memberId', async () => {
    const supabase = makeFakeSupabase(db, opts)
    const result = await createDataRequest(supabase as any, '', null, 'correction')
    expect(result.ok).toBe(false)
  })

  it('listMemberDataRequests returns only that member\'s requests, newest first', async () => {
    db.member_data_requests.push(
      { id: 'r1', member_id: 'member-1', request_type: 'correction', status: 'pending', submitted_at: '2026-01-01T00:00:00Z' },
      { id: 'r2', member_id: 'member-2', request_type: 'correction', status: 'pending', submitted_at: '2026-01-02T00:00:00Z' },
      { id: 'r3', member_id: 'member-1', request_type: 'deletion', status: 'pending', submitted_at: '2026-01-03T00:00:00Z' },
    )
    const supabase = makeFakeSupabase(db, opts)
    const requests = await listMemberDataRequests(supabase as any, 'member-1')
    expect(requests.map(r => r.id)).toEqual(['r3', 'r1']) // member-2's row excluded
  })
})
