import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

// Phase 4 Part 4 — regression coverage for the double-checkout race in
// app/api/razorpay/create-subscription/route.ts: two nearly-simultaneous
// requests for the same Individual profile must never both succeed in
// creating a Razorpay subscription. The fake in-memory DB (testUtils.ts)
// resolves through real Promise microtasks, so racing two POSTs with
// Promise.all genuinely interleaves at each `await` boundary — the same
// point a real concurrent request would interleave against Postgres — so
// this proves the compare-and-swap claim, not just its intent.

process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key'
process.env.RAZORPAY_KEY_ID = 'rzp_test_fake'
process.env.RAZORPAY_KEY_SECRET = 'fake_secret'
process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_fake'

const hoisted = vi.hoisted(() => ({
  db: {} as Record<string, Record<string, unknown>[]>,
  currentUser: null as { id: string } | null,
  createSubscriptionCalls: 0,
}))

vi.mock('@/lib/supabase/server', async () => {
  const { makeFakeSupabase } = await import('./testUtils')
  const buildClient = () => ({
    auth: { getUser: async () => ({ data: { user: hoisted.currentUser }, error: null }) },
    from: (table: string) => makeFakeSupabase(hoisted.db).from(table),
  })
  return { createClient: buildClient, createServiceClient: buildClient }
})

vi.mock('@/lib/razorpay', () => ({
  isConfigured: () => true,
  createSubscription: vi.fn(async (_planId: string, _opts: unknown) => {
    hoisted.createSubscriptionCalls += 1
    // A tiny delay so two racing calls (if the race fix ever regressed and
    // let both through) would genuinely overlap here rather than the test
    // passing by accident of synchronous execution order.
    await new Promise(resolve => setTimeout(resolve, 5))
    return { id: `sub_fake_${hoisted.createSubscriptionCalls}`, status: 'created' }
  }),
}))

let POST: typeof import('@/app/api/razorpay/create-subscription/route').POST

beforeEach(async () => {
  hoisted.db = {}
  hoisted.currentUser = null
  hoisted.createSubscriptionCalls = 0
  vi.resetModules()
  const mod = await import('@/app/api/razorpay/create-subscription/route')
  POST = mod.POST
})

function seedIndividual(opts: { userId: string; profileId: string; status?: string; razorpaySubId?: string | null }) {
  hoisted.currentUser = { id: opts.userId }
  ;(hoisted.db.profiles ||= []).push({
    id: opts.profileId,
    user_id: opts.userId,
    gym_id: null,
    role: 'member',
    audience: 'individual',
    subscription_status: opts.status ?? 'inactive',
    razorpay_subscription_id: opts.razorpaySubId ?? null,
  })
  ;(hoisted.db.billing_plan_map ||= []).push({ plan_key: 'individual_pro', razorpay_plan_id: 'plan_pro_fake' })
}

function req(planKey = 'individual_pro') {
  return new NextRequest('http://localhost/api/razorpay/create-subscription', {
    method: 'POST',
    body: JSON.stringify({ planKey }),
  })
}

describe('POST /api/razorpay/create-subscription — double-checkout race (Phase 4 Part 4)', () => {
  it('two simultaneous requests for the same eligible profile: exactly one succeeds, exactly one Razorpay subscription is created', async () => {
    seedIndividual({ userId: 'u1', profileId: 'p1' })

    const [resA, resB] = await Promise.all([POST(req()), POST(req())])
    const [dataA, dataB] = await Promise.all([resA.json(), resB.json()])

    const statuses = [resA.status, resB.status].sort()
    expect(statuses).toEqual([200, 409])

    const winner = resA.status === 200 ? dataA : dataB
    const loser = resA.status === 200 ? dataB : dataA
    expect(winner.subscriptionId).toBeTruthy()
    expect(loser.reason).toBe('checkout_in_progress')

    // The actual, most important assertion: Razorpay was only ever asked to
    // create ONE subscription, not two.
    expect(hoisted.createSubscriptionCalls).toBe(1)

    const profile = hoisted.db.profiles!.find(p => p.id === 'p1')!
    expect(profile.subscription_status).toBe('pending_authorization')
    expect(profile.razorpay_subscription_id).toBe(winner.subscriptionId)
  })

  it('a genuinely sequential retry after a completed checkout is still correctly blocked (not a race — the fast-path guard)', async () => {
    seedIndividual({ userId: 'u2', profileId: 'p2', status: 'pending_authorization', razorpaySubId: 'sub_existing' })

    const res = await POST(req())
    const data = await res.json()

    expect(res.status).toBe(409)
    expect(hoisted.createSubscriptionCalls).toBe(0)
    expect(data.reason).toBeTruthy()
  })

  it('releases the claim on a Razorpay failure, so a genuine retry afterward is NOT permanently blocked', async () => {
    const { createSubscription } = await import('@/lib/razorpay')
    ;(createSubscription as ReturnType<typeof vi.fn>).mockImplementationOnce(async () => {
      throw new Error('Razorpay unreachable')
    })

    seedIndividual({ userId: 'u3', profileId: 'p3' })

    const failedRes = await POST(req())
    expect(failedRes.status).toBe(500)

    const profileAfterFailure = hoisted.db.profiles!.find(p => p.id === 'p3')!
    // Claim was released back to its pre-checkout state — NOT stuck at
    // 'pending_authorization' forever.
    expect(profileAfterFailure.subscription_status).toBe('inactive')

    const retryRes = await POST(req())
    const retryData = await retryRes.json()
    expect(retryRes.status).toBe(200)
    expect(retryData.subscriptionId).toBeTruthy()
  })

  it("the claim is scoped per-profile — one person's checkout never blocks a different person's", async () => {
    seedIndividual({ userId: 'u4', profileId: 'p4' })
    // Seed a second, independent user (seedIndividual would overwrite hoisted.currentUser).
    ;(hoisted.db.profiles ||= []).push({
      id: 'p5', user_id: 'u5', gym_id: null, role: 'member', audience: 'individual',
      subscription_status: 'inactive', razorpay_subscription_id: null,
    })

    hoisted.currentUser = { id: 'u4' }
    const resA = await POST(req())
    hoisted.currentUser = { id: 'u5' }
    const resB = await POST(req())

    expect(resA.status).toBe(200)
    expect(resB.status).toBe(200)
    expect(hoisted.createSubscriptionCalls).toBe(2)
  })

  // Phase 4 Part 12 — dual-context isolation. A person with BOTH a Gym and
  // an Individual profiles row (same user_id, different audience) buying an
  // Individual plan must claim/checkout ONLY their Individual row — their
  // Gym row (and its own, unrelated subscription_status/razorpay_subscription_id)
  // must never be read, matched, or written by this route.
  it("a dual-context person's Individual checkout never touches their Gym profile row", async () => {
    hoisted.currentUser = { id: 'u6' }
    // The SAME user_id, two audience-scoped rows — exactly Phase 6.6's
    // multi-product identity shape.
    ;(hoisted.db.profiles ||= []).push(
      { id: 'p6-gym', user_id: 'u6', gym_id: 'gym-1', role: 'gym_owner', audience: 'gym', subscription_status: 'active', razorpay_subscription_id: 'sub_gym_untouched' },
      { id: 'p6-ind', user_id: 'u6', gym_id: null, role: 'member', audience: 'individual', subscription_status: 'inactive', razorpay_subscription_id: null },
    )
    ;(hoisted.db.billing_plan_map ||= []).push({ plan_key: 'individual_pro', razorpay_plan_id: 'plan_pro_fake' })

    const res = await POST(req('individual_pro'))
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(data.subscriptionId).toBeTruthy()

    const gymProfile = hoisted.db.profiles!.find(p => p.id === 'p6-gym')!
    const indProfile = hoisted.db.profiles!.find(p => p.id === 'p6-ind')!
    // The Gym row is byte-for-byte untouched.
    expect(gymProfile.subscription_status).toBe('active')
    expect(gymProfile.razorpay_subscription_id).toBe('sub_gym_untouched')
    // Only the Individual row was claimed/updated.
    expect(indProfile.subscription_status).toBe('pending_authorization')
    expect(indProfile.razorpay_subscription_id).toBe(data.subscriptionId)
  })
})
