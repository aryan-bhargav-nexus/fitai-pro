import crypto from 'crypto'

// Lightweight Razorpay REST client — no SDK dependency. All secrets are read
// from environment variables at runtime and never logged.
const RZP_BASE = 'https://api.razorpay.com/v1'

function keyId(): string {
  const id = process.env.RAZORPAY_KEY_ID
  if (!id) throw new Error('RAZORPAY_KEY_ID is not set')
  return id
}

function authHeader(): string {
  const id = keyId()
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!secret) throw new Error('RAZORPAY_KEY_SECRET is not set')
  return 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64')
}

export function isConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
}

export function isLiveMode(): boolean {
  return (process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_')
}

async function rzp<T = any>(path: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
  const res = await fetch(`${RZP_BASE}${path}`, {
    method,
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json: any
  try { json = text ? JSON.parse(text) : {} } catch { json = { raw: text } }
  if (!res.ok) {
    const msg = json?.error?.description || json?.error?.reason || `Razorpay ${res.status}`
    throw new Error(`Razorpay API error: ${msg}`)
  }
  return json as T
}

// Create a recurring monthly Plan. amountPaise = rupees * 100.
export async function createPlan(name: string, amountPaise: number, description: string): Promise<{ id: string }> {
  return rzp('/plans', 'POST', {
    period: 'monthly',
    interval: 1,
    item: { name, amount: amountPaise, currency: 'INR', description },
  })
}

// Create a subscription against a plan. total_count = number of billing cycles.
//
// Phase 6 Part 4/6, reconciled to 7 days by Phase 6.7: `startAt` is
// Razorpay's documented mechanism for a free trial on a recurring
// subscription — the customer authorizes the mandate now (via Razorpay
// Checkout, same client-side flow already used for immediate-charge plans),
// but the first actual charge is deferred to `startAt`. This is how
// "establish authorization before the trial, first real charge only after
// TRIAL_LENGTH_DAYS (7) days" is implemented without ever handling a raw
// card/payment credential ourselves. `startAt` is computed by the caller
// (app/api/razorpay/create-subscription/route.ts) from the single canonical
// TRIAL_LENGTH_DAYS constant — never a second, independently-hardcoded
// number here.
//
// CONFIDENCE NOTE (Phase 6 report, Section 2): `start_at` on subscription
// creation, and the `subscription.authenticated` webhook event firing once
// the mandate is confirmed (ahead of any charge), reflect Razorpay's
// documented Subscriptions API behavior as understood at implementation
// time — this has NOT been exercised against live or test-mode Razorpay in
// this session (no Razorpay credentials are configured in this
// environment). Verify both in Razorpay TEST mode before this trial flow
// is relied on in production.
// Phase 2 Part 2 — `addons` implements the pay-first upfront charge:
// Razorpay's documented behavior is that an addon attached at subscription
// CREATION time is "collected as part of the authorisation transaction" —
// i.e. charged immediately, even when `startAt` defers the recurring cycle
// (see the CONFIDENCE NOTE on computeIndividualPayFirstPatch in
// lib/individual/subscriptionWebhookLogic.ts for exactly how confident this
// is, and what to verify in TEST mode before relying on it). Each addon's
// `amount` is in paise, matching every other amount in this codebase.
export interface SubscriptionAddon {
  itemName: string
  amountPaise: number
}

export async function createSubscription(planId: string, opts: {
  totalCount?: number
  notes?: Record<string, string>
  customerNotify?: boolean
  startAt?: number // Unix seconds — delays the first RECURRING charge to this moment (trial support, or Phase 2's 40-day bonus window)
  addons?: SubscriptionAddon[] // Phase 2 — upfront amount(s) collected during authorization, independent of startAt
} = {}): Promise<{ id: string; short_url?: string; status: string }> {
  return rzp('/subscriptions', 'POST', {
    plan_id: planId,
    total_count: opts.totalCount ?? 120, // ~10 years of monthly cycles
    customer_notify: opts.customerNotify === false ? 0 : 1,
    notes: opts.notes || {},
    ...(opts.startAt ? { start_at: opts.startAt } : {}),
    ...(opts.addons && opts.addons.length > 0
      ? { addons: opts.addons.map(a => ({ item: { name: a.itemName, amount: a.amountPaise, currency: 'INR' } })) }
      : {}),
  })
}

export async function fetchSubscription(subscriptionId: string): Promise<any> {
  return rzp(`/subscriptions/${subscriptionId}`, 'GET')
}

export async function cancelSubscription(subscriptionId: string, cancelAtCycleEnd = true): Promise<any> {
  return rzp(`/subscriptions/${subscriptionId}/cancel`, 'POST', { cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0 })
}

// Phase 6 Part 15 — webhook idempotency. A retried delivery of the exact
// same event carries the exact same raw body, so hashing it is a correct,
// self-contained dedup key that doesn't depend on trusting any specific
// Razorpay header. Not a secret — this never needs to be timing-safe.
export function hashWebhookBody(rawBody: string): string {
  return crypto.createHash('sha256').update(rawBody).digest('hex')
}

// Verify a webhook came from Razorpay (HMAC-SHA256 over the raw body).
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret || !signature) return false
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  } catch {
    return false
  }
}

// Verify the client-side checkout handshake (payment + subscription ids).
export function verifyPaymentSignature(subscriptionId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!secret) return false
  // For subscriptions Razorpay signs payment_id + '|' + subscription_id
  const expected = crypto.createHmac('sha256', secret).update(`${paymentId}|${subscriptionId}`).digest('hex')
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  } catch {
    return false
  }
}

// Phase 2.5B minimization: Razorpay's payment/customer webhook entities can
// include direct PII (email, contact/phone) that the STATUS_MAP logic in
// app/api/razorpay/webhook/route.ts never reads — only ids/status/timestamps
// drive billing state. Strip those keys before the payload is archived to
// billing_events, recursively (the fields can appear at several nesting
// levels depending on event type). Never mutates the input.
const STRIPPED_KEYS = new Set(['email', 'contact', 'phone'])

export function minimizeWebhookPayload<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(minimizeWebhookPayload) as unknown as T
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (STRIPPED_KEYS.has(key)) continue
      out[key] = minimizeWebhookPayload(val)
    }
    return out as T
  }
  return value
}
