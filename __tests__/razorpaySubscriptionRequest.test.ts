import { describe, it, expect, vi, afterEach } from 'vitest'
import { createSubscription } from '@/lib/razorpay'

// Phase 2 Part 22 — verify the actual HTTP request createSubscription sends
// to Razorpay contains exactly what the pay-first design requires: the
// monthly plan_id, a future start_at (the Day-40 first renewal), and an
// upfront addon equal to the tier price. This is the request-SHAPE contract
// only — no live/TEST Razorpay account is configured in this environment
// (Phase 2 report Part 20), so this cannot verify Razorpay's own server-side
// behavior, only that we ask for the documented mechanism correctly.
describe('createSubscription — request shape for the pay-first flow', () => {
  const originalFetch = global.fetch
  const originalKeyId = process.env.RAZORPAY_KEY_ID
  const originalSecret = process.env.RAZORPAY_KEY_SECRET

  afterEach(() => {
    global.fetch = originalFetch
    process.env.RAZORPAY_KEY_ID = originalKeyId
    process.env.RAZORPAY_KEY_SECRET = originalSecret
    vi.restoreAllMocks()
  })

  it('sends plan_id, a future start_at, and an addons array with the upfront amount', async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_fake'
    process.env.RAZORPAY_KEY_SECRET = 'fake_secret'

    let capturedBody: any = null
    global.fetch = vi.fn(async (_url: any, init: any) => {
      capturedBody = JSON.parse(init.body)
      return {
        ok: true,
        text: async () => JSON.stringify({ id: 'sub_fake123', status: 'created' }),
      } as any
    }) as any

    const startAt = Math.floor(Date.now() / 1000) + 40 * 86_400
    const result = await createSubscription('plan_elite_123', {
      startAt,
      addons: [{ itemName: 'Elite — first month (upfront)', amountPaise: 99_900 }],
      notes: { plan_key: 'individual_elite', billing_model: 'pay_first_40day' },
    })

    expect(result.id).toBe('sub_fake123')
    expect(capturedBody.plan_id).toBe('plan_elite_123')
    expect(capturedBody.start_at).toBe(startAt)
    expect(capturedBody.notes.billing_model).toBe('pay_first_40day')
    expect(capturedBody.addons).toEqual([
      { item: { name: 'Elite — first month (upfront)', amount: 99_900, currency: 'INR' } },
    ])
  })

  it('omits addons entirely when none are provided (org/gym subscriptions, unaffected by Phase 2)', async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_fake'
    process.env.RAZORPAY_KEY_SECRET = 'fake_secret'

    let capturedBody: any = null
    global.fetch = vi.fn(async (_url: any, init: any) => {
      capturedBody = JSON.parse(init.body)
      return { ok: true, text: async () => JSON.stringify({ id: 'sub_org123', status: 'created' }) } as any
    }) as any

    await createSubscription('plan_gym_100', { notes: { plan_key: 'gym_100' } })
    expect(capturedBody.addons).toBeUndefined()
    expect(capturedBody.start_at).toBeUndefined()
  })
})
