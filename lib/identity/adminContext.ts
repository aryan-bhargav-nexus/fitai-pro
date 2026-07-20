// Vytal — Phase 6.6 Part 14-17. Product-specific admin access, kept
// entirely separate from the multi-PRODUCT-CONTEXT model above (a person's
// own Gym/Individual/Trainer memberships) — this is about who may
// ADMINISTER a product, not who is a customer of it.
//
// Gym admin access is UNCHANGED: it's still exactly `profiles.role =
// 'super_admin'` on the person's primary row — the existing, untouched
// mechanism every prior phase built on. Trainer/Individual admin access is
// new: rows in `admin_product_contexts` (supabase/multi-product-identity.sql),
// only ever written by a service-role migration (see
// supabase/founder-admin-bootstrap.sql) — never by application code
// checking a hardcoded email.

import type { SupabaseClient } from '@supabase/supabase-js'

export interface AdminProductAccess {
  gym: boolean
  trainer: boolean
  individual: boolean
}

export async function getAdminProductAccess(supabase: SupabaseClient, userId: string): Promise<AdminProductAccess> {
  const [{ data: primaryProfile }, { data: grants }] = await Promise.all([
    supabase.from('profiles').select('role').eq('user_id', userId).eq('is_primary', true).maybeSingle(),
    supabase.from('admin_product_contexts').select('product').eq('user_id', userId),
  ])

  const granted = new Set((grants || []).map((g: { product: string }) => g.product))
  return {
    gym: primaryProfile?.role === 'super_admin',
    trainer: granted.has('trainer'),
    individual: granted.has('individual'),
  }
}

export function hasAnyAdminAccess(access: AdminProductAccess): boolean {
  return access.gym || access.trainer || access.individual
}
