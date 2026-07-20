import type { SupabaseClient } from '@supabase/supabase-js'
import { hasFullIndividualEntitlement } from './trialState'

// Phase 7 Part 2 — the ONE place every sensitive VYRA endpoint resolves
// "does this session actually have a currently-entitled Vytal Individual
// context." Previously each VYRA route independently checked only
// `profile.audience === 'individual'`, which proves someone HAS an
// Individual context, not that it's currently entitled to anything — a
// free-preview, expired-trial, cancelled, or expired-subscription Individual
// profile passed that check identically to an active trial/paid one.
//
// Resolves the Individual-AUDIENCE-SPECIFIC row (never "whichever row is
// primary" — Phase 6.6 Part 12/13), so a Gym-primary dual-context person
// with a valid Individual trial/subscription is still allowed, and a
// Gym-primary person with an Individual context but no valid entitlement is
// still denied — audience and entitlement are checked independently, never
// substituted for each other.
export interface VyraAccessResult {
  allowed: boolean
  profile: Record<string, any> | null
  reason?: 'no_profile' | 'entitlement_required'
}

export async function resolveVyraAccess(
  supabase: SupabaseClient,
  userId: string,
  now: Date = new Date(),
): Promise<VyraAccessResult> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .eq('audience', 'individual')
    .single()

  if (!profile) return { allowed: false, profile: null, reason: 'no_profile' }

  if (!hasFullIndividualEntitlement(profile, now)) {
    return { allowed: false, profile, reason: 'entitlement_required' }
  }

  return { allowed: true, profile }
}

// Shared response body/status for a denied VYRA request — one consistent
// shape across every route so the client can reliably distinguish "no
// Individual account at all" from "you have one, but it's not currently
// entitled" (the latter should route to reactivation/upgrade, not signup).
export function vyraAccessDeniedResponse(access: VyraAccessResult): { body: { error: string; reason: string }; status: number } {
  if (access.reason === 'no_profile') {
    return { body: { error: 'Profile not found', reason: 'no_profile' }, status: 404 }
  }
  return {
    body: {
      error: 'Your Vytal Individual trial or subscription has ended. Reactivate your plan to continue using VYRA.',
      reason: 'entitlement_required',
    },
    status: 403,
  }
}
