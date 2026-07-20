import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

// __tests__/challengeAuthorization.test.ts
// Regression coverage for the cross-tenant IDOR fix in
// app/api/challenges/route.ts: joining a challenge must verify the
// challenge exists and belongs to the requester's own gym.

process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'

const hoisted = vi.hoisted(() => ({
  db: {} as Record<string, Record<string, unknown>[]>,
  users: {} as Record<string, { id: string }>,
}))

vi.mock('@supabase/supabase-js', async () => {
  const { makeFakeSupabase } = await import('./testUtils')
  return {
    createClient: () => ({
      auth: {
        getUser: async (token?: string) => {
          const user = token ? hoisted.users[token] : undefined
          if (!user) return { data: { user: null }, error: { message: 'invalid token' } }
          return { data: { user }, error: null }
        },
      },
      from: (table: string) => makeFakeSupabase(hoisted.db).from(table),
    }),
  }
})

let POST: typeof import('@/app/api/challenges/route').POST

beforeEach(async () => {
  hoisted.db = {}
  hoisted.users = {}
  vi.resetModules()
  const mod = await import('@/app/api/challenges/route')
  POST = mod.POST
})

function seedProfile(opts: { token: string; userId: string; profileId: string; role: string; gymId: string | null }) {
  hoisted.users[opts.token] = { id: opts.userId }
  // Phase 6.6: is_primary=true — single-context fixture, matching the
  // migration's backfill for all existing accounts.
  ;(hoisted.db.profiles ||= []).push({ id: opts.profileId, user_id: opts.userId, role: opts.role, gym_id: opts.gymId, is_primary: true })
}

function seedChallenge(id: string, gymId: string) {
  ;(hoisted.db.gym_challenges ||= []).push({ id, gym_id: gymId })
}

function req(token: string | null, body?: unknown) {
  return new NextRequest('http://localhost/api/challenges', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

describe('POST /api/challenges (member join)', () => {
  it('allows a member to join a challenge belonging to their own gym', async () => {
    seedProfile({ token: 'member-a', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedChallenge('challenge-a', 'gym-a')

    const res = await POST(req('member-a', { challengeId: 'challenge-a' }))
    expect(res.status).toBe(200)
    const rows = hoisted.db.challenge_members
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ challenge_id: 'challenge-a', member_id: 'p-member-a' })
  })

  it('rejects joining a challenge that belongs to a different gym', async () => {
    seedProfile({ token: 'member-a', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedChallenge('challenge-b', 'gym-b')

    const res = await POST(req('member-a', { challengeId: 'challenge-b' }))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/does not belong to your gym/i)
    expect(hoisted.db.challenge_members || []).toHaveLength(0)
  })

  it('rejects an invalid/nonexistent challengeId', async () => {
    seedProfile({ token: 'member-a', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })

    const res = await POST(req('member-a', { challengeId: 'does-not-exist' }))
    expect(res.status).toBe(404)
    expect((await res.json()).error).toMatch(/not found/i)
    expect(hoisted.db.challenge_members || []).toHaveLength(0)
  })
})
