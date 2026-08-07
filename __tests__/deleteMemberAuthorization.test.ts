import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

// __tests__/deleteMemberAuthorization.test.ts
// Regression coverage for the cross-tenant trainer-deletion fix in
// app/api/delete-member/route.ts: a gym owner must never be able to delete
// a trainer (or anyone else) belonging to a different gym.

process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key'

const hoisted = vi.hoisted(() => ({
  db: {} as Record<string, Record<string, unknown>[]>,
  users: {} as Record<string, { id: string }>,
  failOn: undefined as { table: string; op: 'insert' | 'update' | 'upsert' | 'delete'; error: { code?: string; message: string } } | undefined,
}))

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))

vi.mock('@/lib/supabase/server', async () => {
  const { makeFakeSupabase } = await import('./testUtils')
  const buildClient = () => ({
    auth: {
      getUser: async (token?: string) => {
        const user = token ? hoisted.users[token] : undefined
        if (!user) return { data: { user: null }, error: { message: 'invalid token' } }
        return { data: { user }, error: null }
      },
      admin: {
        deleteUser: async (_userId: string) => ({ error: null }),
      },
    },
    from: (table: string) => makeFakeSupabase(hoisted.db, { failOn: hoisted.failOn }).from(table),
    storage: {
      from: (_bucket: string) => ({
        remove: async (_paths: string[]) => ({ error: null }),
      }),
    },
  })
  return {
    createClient: buildClient,
    createServiceClient: buildClient,
  }
})

let POST: typeof import('@/app/api/delete-member/route').POST

beforeEach(async () => {
  hoisted.db = {}
  hoisted.users = {}
  hoisted.failOn = undefined
  vi.resetModules()
  const mod = await import('@/app/api/delete-member/route')
  POST = mod.POST
})

function seedProfile(opts: { token: string; userId: string; profileId: string; role: string; gymId: string | null }) {
  hoisted.users[opts.token] = { id: opts.userId }
  // Phase 6.6: is_primary=true — every fixture here represents a
  // single-context (pre-multi-product) identity, exactly matching the
  // migration's backfill for all existing accounts.
  ;(hoisted.db.profiles ||= []).push({ id: opts.profileId, user_id: opts.userId, role: opts.role, gym_id: opts.gymId, is_primary: true })
}

function req(token: string, profileId: string) {
  return new NextRequest('http://localhost/api/delete-member', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ profileId }),
  })
}

function profileExists(id: string): boolean {
  return (hoisted.db.profiles || []).some(p => p.id === id)
}

describe('POST /api/delete-member', () => {
  it('allows a gym owner to delete a trainer at their own gym', async () => {
    seedProfile({ token: 'owner-a', userId: 'u-owner-a', profileId: 'p-owner-a', role: 'gym_owner', gymId: 'gym-a' })
    seedProfile({ token: 'ignore1', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })

    const res = await POST(req('owner-a', 'p-trainer-a'))
    expect(res.status).toBe(200)
    expect(profileExists('p-trainer-a')).toBe(false)
  })

  it('rejects a gym owner deleting a trainer at a different gym', async () => {
    seedProfile({ token: 'owner-a', userId: 'u-owner-a', profileId: 'p-owner-a', role: 'gym_owner', gymId: 'gym-a' })
    seedProfile({ token: 'ignore1', userId: 'u-trainer-b', profileId: 'p-trainer-b', role: 'trainer', gymId: 'gym-b' })

    const res = await POST(req('owner-a', 'p-trainer-b'))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/own gym/i)
    expect(profileExists('p-trainer-b')).toBe(true)
  })

  it('rejects a gym owner deleting a member at a different gym', async () => {
    seedProfile({ token: 'owner-a', userId: 'u-owner-a', profileId: 'p-owner-a', role: 'gym_owner', gymId: 'gym-a' })
    seedProfile({ token: 'ignore1', userId: 'u-member-b', profileId: 'p-member-b', role: 'member', gymId: 'gym-b' })

    const res = await POST(req('owner-a', 'p-member-b'))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/own gym/i)
    expect(profileExists('p-member-b')).toBe(true)
  })

  it('allows a super_admin to delete a trainer at any gym', async () => {
    seedProfile({ token: 'admin', userId: 'u-admin', profileId: 'p-admin', role: 'super_admin', gymId: null })
    seedProfile({ token: 'ignore1', userId: 'u-trainer-b', profileId: 'p-trainer-b', role: 'trainer', gymId: 'gym-b' })

    const res = await POST(req('admin', 'p-trainer-b'))
    expect(res.status).toBe(200)
    expect(profileExists('p-trainer-b')).toBe(false)
  })

  it('does not report success when the profile row itself fails to delete', async () => {
    seedProfile({ token: 'owner-a', userId: 'u-owner-a', profileId: 'p-owner-a', role: 'gym_owner', gymId: 'gym-a' })
    seedProfile({ token: 'ignore1', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    hoisted.failOn = { table: 'profiles', op: 'delete', error: { message: 'connection reset' } }

    const res = await POST(req('owner-a', 'p-trainer-a'))
    expect(res.status).not.toBe(200)
    expect((await res.json()).success).not.toBe(true)
    // The row must still exist — a failed delete must never be reported as done.
    expect(profileExists('p-trainer-a')).toBe(true)
  })
})
