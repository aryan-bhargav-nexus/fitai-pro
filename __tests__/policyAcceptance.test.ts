import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { recordAcceptance, getAcceptanceStatus } from '@/lib/services/policyAcceptance'
import { CURRENT_POLICY_VERSIONS } from '@/lib/privacy/policies'

describe('policyAcceptance', () => {
  let db: FakeDB
  beforeEach(() => { db = { policy_acceptances: [] } })

  it('records acceptance of both current policy types in one call', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    const result = await recordAcceptance(supabase as any, 'member-1', 'self_signup')
    expect(result.ok).toBe(true)
    expect(db.policy_acceptances).toHaveLength(2)
    const types = db.policy_acceptances.map(r => r.policy_type).sort()
    expect(types).toEqual(['privacy', 'terms'])
    for (const row of db.policy_acceptances) {
      expect(row.source).toBe('self_signup')
      expect(row.member_id).toBe('member-1')
    }
  })

  it('records the exact current version, server-resolved, not client-suppliable', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    await recordAcceptance(supabase as any, 'member-1', 'first_login')
    const privacyRow = db.policy_acceptances.find(r => r.policy_type === 'privacy')
    expect(privacyRow?.policy_version).toBe(CURRENT_POLICY_VERSIONS.privacy.version)
  })

  it('retrying acceptance of the same version is idempotent — no duplicate rows', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    await recordAcceptance(supabase as any, 'member-1', 'self_signup')
    const result2 = await recordAcceptance(supabase as any, 'member-1', 'self_signup')
    expect(result2.ok).toBe(true)
    expect(db.policy_acceptances).toHaveLength(2) // still just one row per policy type
  })

  it('rejects a missing memberId', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    const result = await recordAcceptance(supabase as any, '', 'self_signup')
    expect(result.ok).toBe(false)
    expect(db.policy_acceptances).toHaveLength(0)
  })

  it('getAcceptanceStatus reports false for a member with no acceptance on file', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    const status = await getAcceptanceStatus(supabase as any, 'member-2')
    expect(status).toEqual({ privacy: false, terms: false, allCurrent: false })
  })

  it('getAcceptanceStatus reports true once both current-version rows exist', async () => {
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    await recordAcceptance(supabase as any, 'member-3', 'self_signup')
    const status = await getAcceptanceStatus(supabase as any, 'member-3')
    expect(status).toEqual({ privacy: true, terms: true, allCurrent: true })
  })

  it('accepting an OLD version on file does not satisfy the CURRENT-version check', async () => {
    db.policy_acceptances.push({
      id: 'x', member_id: 'member-4', policy_type: 'privacy', policy_version: '2025-01', source: 'self_signup', accepted_at: '2025-01-01',
    })
    const supabase = makeFakeSupabase(db, { uniqueKeys: { policy_acceptances: ['member_id', 'policy_type', 'policy_version'] } })
    const status = await getAcceptanceStatus(supabase as any, 'member-4')
    expect(status.privacy).toBe(false)
    expect(status.allCurrent).toBe(false)
  })
})
