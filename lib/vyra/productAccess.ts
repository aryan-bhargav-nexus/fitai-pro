import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveVyraAccess } from '@/lib/individual/vyraAccess'
import { resolveWorkoutMemberContext } from '@/lib/services/workout'
import type { ProductContext, VyraProductAccessResult } from './types'

// Phase 3A Part 3 — one entry point both chat routes resolve product access
// through, without changing either product's underlying authorization model.
// `product` is always a hardcoded literal supplied by the caller (never
// derived from `is_primary` or a client-supplied id) — the two branches below
// each still resolve strictly from the server-derived `userId`.
//
// Individual and Gym intentionally use DIFFERENT resolvers with different
// semantics, and this wrapper does not unify those semantics:
//   - individual: resolveVyraAccess — audience='individual' AND current
//     entitlement (trial/subscription). A lapsed Individual profile is denied.
//   - gym: resolveWorkoutMemberContext — audience='gym' AND role='member'.
//     No entitlement concept exists for Gym today; this phase does not add
//     one (Part 4: unifying architecture is not the same as unifying
//     permissions).
export async function resolveVyraProductAccess(
  supabase: SupabaseClient,
  userId: string,
  product: ProductContext,
): Promise<VyraProductAccessResult> {
  if (product === 'individual') {
    const access = await resolveVyraAccess(supabase, userId)
    return { allowed: access.allowed, product, profile: access.profile, reason: access.reason }
  }

  const profile = await resolveWorkoutMemberContext(supabase, userId, 'gym')
  if (!profile) return { allowed: false, product, profile: null, reason: 'no_profile' }
  return { allowed: true, product, profile }
}
