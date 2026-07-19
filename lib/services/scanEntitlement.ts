import type { SupabaseClient } from '@supabase/supabase-js'
import { getPlan } from '@/lib/billing/plans'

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
export async function getScanEntitlement(
  supabase: SupabaseClient,
  profile: { id: string; role: string; plan_tier: string | null },
): Promise<ScanEntitlement> {
  const isAdmin = profile.role === 'super_admin'
  const memberTier = profile.plan_tier || null
  const isFree = !isAdmin && memberTier === 'free'
  const paidPlan = getPlan(memberTier || undefined)
  const cap: number | null = isAdmin ? null : (isFree ? 1 : (paidPlan?.scansPerMonth ?? null))

  if (cap == null) return { cap: null, used: 0, remaining: null, isFree }

  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)

  const query = supabase.from('scan_events').select('*', { count: 'exact', head: true }).eq('member_id', profile.id)
  const { count } = isFree ? await query : await query.gte('created_at', monthStart.toISOString())
  const used = count || 0
  return { cap, used, remaining: Math.max(cap - used, 0), isFree }
}
