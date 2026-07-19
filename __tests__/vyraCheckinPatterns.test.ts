import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { detectPattern } from '@/lib/individual/checkinPatterns'

function checkin(memberId: string, domain: string, score: number, daysAgo: number) {
  return { member_id: memberId, domain, normalized_score: score, created_at: new Date(Date.now() - daysAgo * 86_400_000).toISOString() }
}

describe('detectPattern — Phase 4 Part 18, conservative pattern detection', () => {
  it('one poor check-in is never a pattern', async () => {
    const db: FakeDB = { individual_checkins: [checkin('m1', 'recovery', 20, 0)] }
    const supabase = makeFakeSupabase(db) as never
    const result = await detectPattern(supabase, 'm1', 'recovery')
    expect(result.detected).toBe(false)
  })

  it('two poor of the last three counts as a pattern', async () => {
    const db: FakeDB = {
      individual_checkins: [checkin('m1', 'recovery', 20, 0), checkin('m1', 'recovery', 25, 1), checkin('m1', 'recovery', 90, 2)],
    }
    const supabase = makeFakeSupabase(db) as never
    const result = await detectPattern(supabase, 'm1', 'recovery')
    expect(result.detected).toBe(true)
    expect(result.poorCount).toBe(2)
  })

  it('three good check-ins is not a pattern', async () => {
    const db: FakeDB = {
      individual_checkins: [checkin('m1', 'recovery', 80, 0), checkin('m1', 'recovery', 85, 1), checkin('m1', 'recovery', 90, 2)],
    }
    const supabase = makeFakeSupabase(db) as never
    const result = await detectPattern(supabase, 'm1', 'recovery')
    expect(result.detected).toBe(false)
    expect(result.poorCount).toBe(0)
  })

  it('does not detect a pattern from fewer than the full window, even if all are poor', async () => {
    const db: FakeDB = { individual_checkins: [checkin('m1', 'recovery', 10, 0), checkin('m1', 'recovery', 15, 1)] }
    const supabase = makeFakeSupabase(db) as never
    const result = await detectPattern(supabase, 'm1', 'recovery')
    expect(result.detected).toBe(false) // only 2 of the required 3-window observations exist
  })

  it('only considers the specified domain, not other domains\' scores', async () => {
    const db: FakeDB = {
      individual_checkins: [
        checkin('m1', 'nutrition_adherence', 10, 0), checkin('m1', 'nutrition_adherence', 15, 1), checkin('m1', 'nutrition_adherence', 5, 2),
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const result = await detectPattern(supabase, 'm1', 'recovery')
    expect(result.detected).toBe(false)
    expect(result.windowSize).toBe(0)
  })

  it('never mixes up two different members', async () => {
    const db: FakeDB = {
      individual_checkins: [checkin('m2', 'recovery', 10, 0), checkin('m2', 'recovery', 15, 1), checkin('m2', 'recovery', 5, 2)],
    }
    const supabase = makeFakeSupabase(db) as never
    const result = await detectPattern(supabase, 'm1', 'recovery')
    expect(result.detected).toBe(false)
  })
})
