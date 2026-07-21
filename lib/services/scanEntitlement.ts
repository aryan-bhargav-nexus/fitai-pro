import type { SupabaseClient } from '@supabase/supabase-js'
import { getPlan } from '@/lib/billing/plans'
import { getEffectiveEntitlementTier } from '@/lib/individual/trialState'
import { getBcaEntitlement } from '@/lib/individual/entitlements'

export interface ScanEntitlement {
  cap: number | null // null = uncapped (admin)
  used: number
  remaining: number | null
  isFree: boolean
}

// Read-only mirror of the cap-check formula enforced in
// app/api/generate-plans/route.ts. Deliberately NOT a refactor of that
// route — Phase 2 avoids touching the live, revenue-critical scan-consumption
// path on a shared endpoint. This exists purely so a reminder banner can
// state entitlement honestly (Phase 2 Part 8: "do not present the CTA as
// though another analysis is freely available") without duplicating or
// second-guessing the actual enforcement, which still happens exactly once,
// server-side, inside generate-plans.
//
// Phase 6 Part 3: a person on a trial or paid Individual plan is now shown
// their real, separately-tracked BCA allowance (getBcaEntitlement) rather
// than the old combined scan cap — individual_* plans no longer define
// scansPerMonth at all (see lib/billing/plans.ts), so this branch is
// required, not optional, to avoid silently reporting "uncapped" here.
// Free-preview and any non-Individual audience keep the original, unchanged
// 1-lifetime-scan behavior.
export async function getScanEntitlement(
  supabase: SupabaseClient,
  profile: {
    id: string
    role: string
    plan_tier: string | null
    subscription_status?: string | null
    trial_started_at?: string | null
    // Phase 7 Part 2 — required so getEffectiveEntitlementTier can correctly
    // deny an expired trial (subscription_status can still read 'trialing'
    // for a brief window before the conversion webhook lands).
    trial_ends_at?: string | null
    current_period_start?: string | null
    complimentary_expires_at?: string | null
  },
): Promise<ScanEntitlement> {
  const isAdmin = profile.role === 'super_admin'
  if (isAdmin) return { cap: null, used: 0, remaining: null, isFree: false }

  const effectiveTier = getEffectiveEntitlementTier({
    subscription_status: profile.subscription_status ?? null,
    plan_tier: profile.plan_tier,
    trial_ends_at: profile.trial_ends_at ?? null,
    complimentary_expires_at: profile.complimentary_expires_at ?? null,
  })
  if (effectiveTier) {
    const bca = await getBcaEntitlement(supabase, {
      id: profile.id,
      role: profile.role,
      plan_tier: profile.plan_tier,
      subscription_status: profile.subscription_status ?? null,
      trial_started_at: profile.trial_started_at ?? null,
      trial_ends_at: profile.trial_ends_at ?? null,
      day_5_reminder_sent_at: null,
      day_6_reminder_sent_at: null,
      current_period_start: profile.current_period_start ?? null,
      complimentary_expires_at: profile.complimentary_expires_at ?? null,
    })
    return { cap: bca.cap, used: bca.used, remaining: bca.remaining, isFree: false }
  }

  const memberTier = profile.plan_tier || null
  const isFree = memberTier === 'free' || memberTier == null
  const paidPlan = getPlan(memberTier || undefined)
  const cap: number | null = isFree ? 1 : null // no paid, non-trial/active tier ever reaches here for Individual
  void paidPlan

  if (cap == null) return { cap: null, used: 0, remaining: null, isFree }

  const query = supabase.from('scan_events').select('*', { count: 'exact', head: true }).eq('member_id', profile.id)
  const { count } = await query
  const used = count || 0
  return { cap, used, remaining: Math.max(cap - used, 0), isFree }
}
