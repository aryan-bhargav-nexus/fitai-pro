import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { BILLING_PLANS } from '@/lib/billing/plans'
import { createPlan, isConfigured, isLiveMode } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'

export const maxDuration = 60

// One-time setup: creates a Razorpay Plan for each billing tier and stores the
// resulting plan_id in billing_plan_map. Idempotent — tiers already mapped are
// skipped, so re-running never creates duplicates.
// Guarded by a secret key in the query string.
const SETUP_KEY = 'vytal-rzp-setup-6d1f8a'

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url)
    if (url.searchParams.get('key') !== SETUP_KEY) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    // ?force=1 recreates every plan — needed when switching test → live, since
    // the test plan_ids are stale in live mode.
    const force = url.searchParams.get('force') === '1'
    if (!isConfigured()) {
      return NextResponse.json({ error: 'Razorpay keys are not set in the environment yet.' }, { status: 400 })
    }

    const supabase = createServiceClient()
    const { data: existingRows } = await supabase.from('billing_plan_map').select('plan_key, razorpay_plan_id')
    const existing = new Map((existingRows || []).map(r => [r.plan_key, r.razorpay_plan_id]))

    const results: Record<string, string> = {}
    const created: string[] = []

    for (const plan of BILLING_PLANS) {
      if (!force && existing.has(plan.key)) {
        results[plan.key] = existing.get(plan.key)!
        continue
      }
      const rzpPlan = await createPlan(
        `Vytal ${plan.label}`,
        plan.amountPaise,
        `${plan.audience} plan — ${plan.label} (₹${plan.priceInr}/mo)`,
      )
      await supabase.from('billing_plan_map').upsert({
        plan_key: plan.key,
        razorpay_plan_id: rzpPlan.id,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'plan_key' })
      results[plan.key] = rzpPlan.id
      created.push(plan.key)
    }

    return NextResponse.json({
      success: true,
      mode: isLiveMode() ? 'LIVE' : 'TEST',
      created,
      total: Object.keys(results).length,
      plans: results,
    })
  } catch (err) {
    await logError('razorpay:setup-plans', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Setup failed' }, { status: 500 })
  }
}
