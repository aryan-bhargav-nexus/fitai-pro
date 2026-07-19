import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { selectNextCheckinQuestion } from '@/lib/individual/checkinEligibility'
import { normalizeCheckinResponse, CHECKIN_QUESTIONS } from '@/lib/individual/checkinQuestions'

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString()
}

describe('selectNextCheckinQuestion — Phase 4 Part 16, deterministic cadence', () => {
  it('offers a question to a member with no check-in history', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const q = await selectNextCheckinQuestion(supabase, 'member-1')
    expect(q).not.toBeNull()
    expect(q!.domain).toBe('recovery') // first priority domain
  })

  it('returns null within the minimum interval since the last check-in of any domain', async () => {
    const db: FakeDB = { individual_checkins: [{ member_id: 'member-1', domain: 'recovery', created_at: daysAgo(0) }] }
    const supabase = makeFakeSupabase(db) as never
    const q = await selectNextCheckinQuestion(supabase, 'member-1')
    expect(q).toBeNull()
  })

  it('does not re-offer a domain still within its cooldown, even after the min interval has passed', async () => {
    const db: FakeDB = { individual_checkins: [{ member_id: 'member-1', domain: 'recovery', created_at: daysAgo(1) }] }
    const supabase = makeFakeSupabase(db) as never
    const q = await selectNextCheckinQuestion(supabase, 'member-1')
    expect(q).not.toBeNull()
    expect(q!.domain).not.toBe('recovery')
  })

  it('prefers whichever eligible domain has gone longest without being asked', async () => {
    // Every other domain was asked recently (still within cooldown, so
    // ineligible) — only recovery (10 days ago) and training_adherence (5
    // days ago) are eligible, isolating the "longest ago wins" comparison
    // from domains that have never been asked at all (which would otherwise
    // always outrank both, correctly, per Part 16's own intent).
    const db: FakeDB = {
      individual_checkins: [
        { member_id: 'member-1', domain: 'recovery', created_at: daysAgo(10) },
        { member_id: 'member-1', domain: 'training_adherence', created_at: daysAgo(5) },
        { member_id: 'member-1', domain: 'session_difficulty', created_at: daysAgo(1) },
        { member_id: 'member-1', domain: 'nutrition_adherence', created_at: daysAgo(1) },
        { member_id: 'member-1', domain: 'sleep', created_at: daysAgo(1) },
        { member_id: 'member-1', domain: 'fatigue', created_at: daysAgo(1) },
        { member_id: 'member-1', domain: 'enjoyment', created_at: daysAgo(1) },
        { member_id: 'member-1', domain: 'schedule', created_at: daysAgo(1) },
        { member_id: 'member-1', domain: 'equipment', created_at: daysAgo(1) },
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const q = await selectNextCheckinQuestion(supabase, 'member-1')
    expect(q!.domain).toBe('recovery') // asked longest ago among eligible domains
  })

  it('a never-asked domain outranks one asked 10 days ago, since it has gone even longer without being asked', async () => {
    const db: FakeDB = { individual_checkins: [{ member_id: 'member-1', domain: 'recovery', created_at: daysAgo(10) }] }
    const supabase = makeFakeSupabase(db) as never
    const q = await selectNextCheckinQuestion(supabase, 'member-1')
    expect(q!.domain).not.toBe('recovery')
  })

  it('never mixes up two different members\' check-in history', async () => {
    const db: FakeDB = { individual_checkins: [{ member_id: 'member-2', domain: 'recovery', created_at: daysAgo(0) }] }
    const supabase = makeFakeSupabase(db) as never
    const q = await selectNextCheckinQuestion(supabase, 'member-1')
    expect(q).not.toBeNull() // member-1 has no history of their own
  })
})

describe('normalizeCheckinResponse', () => {
  it('maps a 1-5 scale to 0-100 linearly', () => {
    const q = CHECKIN_QUESTIONS.recovery
    expect(normalizeCheckinResponse(q, '1')).toBe(0)
    expect(normalizeCheckinResponse(q, '3')).toBe(50)
    expect(normalizeCheckinResponse(q, '5')).toBe(100)
  })

  it('returns null for an out-of-range or non-numeric scale response', () => {
    const q = CHECKIN_QUESTIONS.recovery
    expect(normalizeCheckinResponse(q, '6')).toBeNull()
    expect(normalizeCheckinResponse(q, '0')).toBeNull()
    expect(normalizeCheckinResponse(q, 'abc')).toBeNull()
  })

  it('returns null for yes/no questions (no natural magnitude)', () => {
    expect(normalizeCheckinResponse(CHECKIN_QUESTIONS.schedule, 'yes')).toBeNull()
  })
})
