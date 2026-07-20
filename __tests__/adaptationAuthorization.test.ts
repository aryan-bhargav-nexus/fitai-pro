import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

// __tests__/adaptationAuthorization.test.ts
// Regression coverage for the cross-tenant confused-deputy fix in
// app/api/adaptation/route.ts: POST must verify requester role + full
// requester -> member -> plan ownership chain before creating a request,
// and PATCH must re-verify that chain (not just trust the stored row) and
// enforce a field allowlist before writing to `plans`.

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

let POST: typeof import('@/app/api/adaptation/route').POST
let PATCH: typeof import('@/app/api/adaptation/route').PATCH

beforeEach(async () => {
  hoisted.db = {}
  hoisted.users = {}
  vi.resetModules()
  const mod = await import('@/app/api/adaptation/route')
  POST = mod.POST
  PATCH = mod.PATCH
})

function seedProfile(opts: { token: string; userId: string; profileId: string; role: string; gymId: string | null }) {
  hoisted.users[opts.token] = { id: opts.userId }
  // Phase 6.6: is_primary=true — single-context fixture, matching the
  // migration's backfill for all existing accounts.
  ;(hoisted.db.profiles ||= []).push({ id: opts.profileId, user_id: opts.userId, role: opts.role, gym_id: opts.gymId, is_primary: true })
}

function seedPlan(id: string, memberId: string) {
  ;(hoisted.db.plans ||= []).push({ id, member_id: memberId, trainer_assessment: 'a', workout_plan: 'w', nutrition_plan: 'n' })
}

function seedAdaptationRequest(row: Record<string, unknown>) {
  ;(hoisted.db.ai_adaptation_requests ||= []).push({ status: 'pending', ...row })
}

function req(method: string, token: string | null, body?: unknown) {
  return new NextRequest('http://localhost/api/adaptation', {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

describe('POST /api/adaptation', () => {
  it('rejects a member (non-staff) attempting to create a request', async () => {
    seedProfile({ token: 'member-a', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    const res = await POST(req('POST', 'member-a', {
      memberId: 'p-member-a', planId: 'plan-1', adaptationLevel: 1, proposalText: 'x',
    }))
    expect(res.status).toBe(403)
  })

  it('rejects a target member belonging to a different gym than the requester', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore', userId: 'u-member-b', profileId: 'p-member-b', role: 'member', gymId: 'gym-b' })
    seedPlan('plan-b', 'p-member-b')

    const res = await POST(req('POST', 'trainer-a', {
      memberId: 'p-member-b', planId: 'plan-b', adaptationLevel: 1, proposalText: 'x',
    }))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/your gym/i)
  })

  it('rejects a plan that belongs to a different member than the one supplied', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore1', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedProfile({ token: 'ignore2', userId: 'u-member-a2', profileId: 'p-member-a2', role: 'member', gymId: 'gym-a' })
    seedPlan('plan-a2', 'p-member-a2') // belongs to a *different* member in the same gym

    const res = await POST(req('POST', 'trainer-a', {
      memberId: 'p-member-a', planId: 'plan-a2', adaptationLevel: 1, proposalText: 'x',
    }))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/does not belong to the specified member/i)
  })

  it('rejects proposedChanges containing a field outside the plan-edit allowlist', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedPlan('plan-a', 'p-member-a')

    const res = await POST(req('POST', 'trainer-a', {
      memberId: 'p-member-a', planId: 'plan-a', adaptationLevel: 1, proposalText: 'x',
      proposedChanges: { member_id: 'p-trainer-a' },
    }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/disallowed field/i)
  })

  it('happy path: staff of the member\'s own gym can create a request, and gym_id is server-derived', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedPlan('plan-a', 'p-member-a')

    const res = await POST(req('POST', 'trainer-a', {
      memberId: 'p-member-a', planId: 'plan-a', adaptationLevel: 1, proposalText: 'x',
      proposedChanges: { workout_plan: 'new plan' },
    }))
    expect(res.status).toBe(200)
    const inserted = hoisted.db.ai_adaptation_requests[0]
    expect(inserted.gym_id).toBe('gym-a')
    expect(inserted.plan_id).toBe('plan-a')
  })
})

describe('PATCH /api/adaptation (approve)', () => {
  it('rejects approval when the member\'s current gym no longer matches the stored request gym', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-b' }) // drifted
    seedPlan('plan-a', 'p-member-a')
    seedAdaptationRequest({
      id: 'req-1', gym_id: 'gym-a', plan_id: 'plan-a', member_id: 'p-member-a',
      proposed_changes: { workout_plan: 'x' },
    })

    const res = await PATCH(req('PATCH', 'trainer-a', { requestId: 'req-1', action: 'approve' }))
    expect(res.status).toBe(409)
    expect((await res.json()).error).toMatch(/gym no longer matches/i)
  })

  it('rejects approval when stored proposed_changes contains a disallowed field', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedPlan('plan-a', 'p-member-a')
    seedAdaptationRequest({
      id: 'req-2', gym_id: 'gym-a', plan_id: 'plan-a', member_id: 'p-member-a',
      proposed_changes: { workout_plan: 'x', is_current: true },
    })

    const res = await PATCH(req('PATCH', 'trainer-a', { requestId: 'req-2', action: 'approve' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/disallowed field/i)
  })

  it('happy path: approval applies only allowlisted fields to the plan', async () => {
    seedProfile({ token: 'trainer-a', userId: 'u-trainer-a', profileId: 'p-trainer-a', role: 'trainer', gymId: 'gym-a' })
    seedProfile({ token: 'ignore', userId: 'u-member-a', profileId: 'p-member-a', role: 'member', gymId: 'gym-a' })
    seedPlan('plan-a', 'p-member-a')
    seedAdaptationRequest({
      id: 'req-3', gym_id: 'gym-a', plan_id: 'plan-a', member_id: 'p-member-a',
      proposed_changes: { workout_plan: 'updated workout' },
    })

    const res = await PATCH(req('PATCH', 'trainer-a', { requestId: 'req-3', action: 'approve' }))
    expect(res.status).toBe(200)
    const plan = hoisted.db.plans.find(p => p.id === 'plan-a')
    expect(plan?.workout_plan).toBe('updated workout')
    const updatedRequest = hoisted.db.ai_adaptation_requests.find(r => r.id === 'req-3')
    expect(updatedRequest?.status).toBe('applied')
  })
})
