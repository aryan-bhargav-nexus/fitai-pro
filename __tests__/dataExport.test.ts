import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { exportMemberData, exportMemberDataSafely } from '@/lib/services/dataExport'

describe('exportMemberData', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [], inbody_reports: [], plans: [], plan_versions: [], attendance_logs: [],
      weekly_checkins: [], weekly_checkin_responses: [], chat_messages: [], ai_adaptation_requests: [],
      member_events: [], member_state: [], vytal_score_cache: [], streaks: [], member_badges: [],
      policy_acceptances: [], member_data_requests: [], vytal_memory_snapshots: [],
    }
  })

  it('only returns the requested member\'s rows, never another member\'s', async () => {
    db.inbody_reports.push(
      { id: 'ib-1', member_id: 'member-1', weight_kg: 70 },
      { id: 'ib-2', member_id: 'member-2', weight_kg: 80 },
    )
    db.chat_messages.push(
      { id: 'c1', member_id: 'member-1', content: 'hi' },
      { id: 'c2', member_id: 'member-2', content: 'private to member 2' },
    )
    const supabase = makeFakeSupabase(db)
    const result = await exportMemberData(supabase as any, 'member-1')
    expect(result.body_composition_reports).toHaveLength(1)
    expect((result.body_composition_reports[0] as any).member_id).toBe('member-1')
    expect(result.ai_assistant_conversation).toHaveLength(1)
    expect((result.ai_assistant_conversation[0] as any).content).toBe('hi')
  })

  it('includes the profile row and every documented section', async () => {
    db.profiles.push({ id: 'member-1', name: 'Test Member', email: 't@example.com' })
    const supabase = makeFakeSupabase(db)
    const result = await exportMemberData(supabase as any, 'member-1')
    expect(result.profile).toMatchObject({ id: 'member-1', name: 'Test Member' })
    // Every documented export section from lib/services/dataExport.ts.
    for (const key of [
      'body_composition_reports', 'plans', 'plan_versions', 'attendance',
      'weekly_checkins', 'weekly_checkin_followup_responses', 'ai_assistant_conversation',
      'ai_adaptation_requests', 'member_events', 'current_state_snapshot', 'vytal_score',
      'streak', 'badges', 'policy_acceptances', 'data_requests', 'memory_snapshots',
    ]) {
      expect(result).toHaveProperty(key)
    }
  })

  it('excludes billing_events and error_logs entirely — no query against them', async () => {
    const spy = { billing_events: false, error_logs: false }
    const supabase = makeFakeSupabase(db)
    const originalFrom = supabase.from.bind(supabase)
    supabase.from = ((table: string) => {
      if (table === 'billing_events' || table === 'error_logs') (spy as any)[table] = true
      return originalFrom(table)
    }) as any
    await exportMemberData(supabase as any, 'member-1')
    expect(spy.billing_events).toBe(false)
    expect(spy.error_logs).toBe(false)
  })

  it('a missing profile still produces a valid (empty-profile) export rather than throwing', async () => {
    const supabase = makeFakeSupabase(db)
    const result = await exportMemberData(supabase as any, 'does-not-exist')
    expect(result.profile).toBeNull()
    expect(result.body_composition_reports).toEqual([])
  })

  it('exportMemberDataSafely wraps failures instead of throwing', async () => {
    const supabase = { from: () => { throw new Error('boom') } }
    const result = await exportMemberDataSafely(supabase as any, 'member-1')
    expect(result.ok).toBe(false)
  })
})
