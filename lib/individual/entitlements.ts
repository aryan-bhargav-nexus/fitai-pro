// Vytal Individual — Phase 6 Part 3: BCA analyses and plan regenerations as
// two completely separate, server-enforced monthly entitlements. Neither is
// a shared credit pool, and neither is ever decided by the client — every
// check here reads the member's own profile + their own event history.
//
// Consumption is recorded by the caller (generate-plans route) only AFTER a
// generation has actually succeeded — see bcaAnalysisEvents/
// planRegenerationEvents below, which are pure inserts with no
// "reservation" step, so a failed generation never touches either counter
// (Phase 6 Part 3's "a failed generation must not permanently consume").

import type { SupabaseClient } from '@supabase/supabase-js'
import { getPlan, INDIVIDUAL_USAGE_WINDOW_DAYS } from '@/lib/billing/plans'
import { getEffectiveEntitlementTier, type TrialProfileState } from './trialState'

export interface EntitlementResult {
  cap: number | null // null = this tier has no configured cap (treated as blocked, never "uncapped", for these two entitlements — every real Individual tier defines both)
  used: number
  remaining: number | null
  tier: string | null
}

type EntitlementProfile = TrialProfileState & {
  id: string
  role: string
  current_period_start: string | null
  // Phase 2 Part 1 — the independent, server-owned 30-day usage-window
  // anchor, set once (webhook-only) at first verified payment. Deliberately
  // NOT current_period_start (Razorpay's billing period), so a Day-40
  // recurring charge never resets/stretches BCA or regeneration allowances.
  // Null for every account that predates this anchor (legacy trial/free-
  // preview/complimentary) — see computeUsageWindowStart's fallback below.
  individual_usage_period_start?: string | null
}

// Phase 2 Part 1 — pure, deterministic 30-day usage-window resolution: given
// a fixed anchor (the first verified payment) and "now", returns the START
// of the CURRENT window, never requiring a cron to "roll over" a counter.
// windowIndex = floor((now - anchor) / 30 days); window start = anchor +
// windowIndex * 30 days. Exported so billing-date/usage-window tests can
// exercise the exact boundary math (Day 29 vs Day 30, Day 59 vs Day 60)
// without going through a fake database.
export function computeUsageWindowStart(anchor: Date, now: Date, windowDays: number = INDIVIDUAL_USAGE_WINDOW_DAYS): Date {
  const windowMs = windowDays * 86_400_000
  const elapsed = now.getTime() - anchor.getTime()
  const windowIndex = Math.max(0, Math.floor(elapsed / windowMs))
  return new Date(anchor.getTime() + windowIndex * windowMs)
}

function cycleStart(
  profile: Pick<EntitlementProfile, 'subscription_status' | 'trial_started_at' | 'current_period_start' | 'individual_usage_period_start'>,
  now: Date,
): Date {
  // Phase 2 Part 1 — the new, independent anchor takes priority over
  // EVERYTHING else once it exists: it is set once at first verified
  // payment and never moved again by a renewal, so this is the ONLY branch
  // that ever applies to a person who paid under the new pay-first model,
  // regardless of what subscription_status/current_period_start later do.
  if (profile.individual_usage_period_start) {
    return computeUsageWindowStart(new Date(profile.individual_usage_period_start), now)
  }
  // Legacy fallback #1 — an in-progress (pre-Phase-2) 7-day trial: unchanged.
  if (profile.subscription_status === 'trialing' && profile.trial_started_at) {
    return new Date(profile.trial_started_at)
  }
  // Legacy fallback #2 — a pre-Phase-2 paid account with no usage anchor yet
  // (never silently migrated — see the Phase 2 report's "legacy fallback"
  // section): keeps deriving its usage window from Razorpay's own billing
  // period, exactly as it did before this phase existed.
  if (profile.current_period_start) {
    return new Date(profile.current_period_start)
  }
  // Legacy fallback #3 — free-preview / complimentary accounts, which never
  // had a billing period at all: unchanged calendar-month default.
  const d = new Date(now)
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d
}

async function countEventsSince(supabase: SupabaseClient, table: string, memberId: string, since: Date): Promise<number> {
  const { count } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('member_id', memberId)
    .gte('created_at', since.toISOString())
  return count || 0
}

async function getEntitlement(
  supabase: SupabaseClient,
  profile: EntitlementProfile,
  table: 'bca_analysis_events' | 'plan_regeneration_events',
  capField: 'bcaPerMonth' | 'regenerationsPerMonth',
  now: Date,
): Promise<EntitlementResult> {
  if (profile.role === 'super_admin') return { cap: null, used: 0, remaining: null, tier: null }

  const tier = getEffectiveEntitlementTier(profile, now)
  if (!tier) return { cap: 0, used: 0, remaining: 0, tier: null }

  const plan = getPlan(tier)
  const cap = plan?.[capField] ?? 0
  if (cap <= 0) return { cap: 0, used: 0, remaining: 0, tier }

  const used = await countEventsSince(supabase, table, profile.id, cycleStart(profile, now))
  return { cap, used, remaining: Math.max(cap - used, 0), tier }
}

export const getBcaEntitlement = (supabase: SupabaseClient, profile: EntitlementProfile, now = new Date()) =>
  getEntitlement(supabase, profile, 'bca_analysis_events', 'bcaPerMonth', now)

export const getRegenerationEntitlement = (supabase: SupabaseClient, profile: EntitlementProfile, now = new Date()) =>
  getEntitlement(supabase, profile, 'plan_regeneration_events', 'regenerationsPerMonth', now)

// Called only after a generation has been successfully saved.
export const recordBcaAnalysis = (supabase: SupabaseClient, memberId: string) =>
  supabase.from('bca_analysis_events').insert({ member_id: memberId })

export const recordPlanRegeneration = (supabase: SupabaseClient, memberId: string) =>
  supabase.from('plan_regeneration_events').insert({ member_id: memberId })
