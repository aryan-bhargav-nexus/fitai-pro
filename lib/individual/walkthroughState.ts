// Vytal Individual — Phase 5 Part 11: walkthrough state, read/write.
//
// supabase/individual-walkthroughs.sql adds pwa_walkthrough_seen and
// product_walkthrough_seen to `profiles`, but per Phase 5's explicit
// instruction that migration is NOT auto-applied. Until someone runs it by
// hand, these columns don't exist on the live database — so every read and
// write here is defensive: a missing-column error is caught and reported as
// `source: 'unavailable'` rather than thrown, so the walkthroughs still work
// (via the caller's localStorage fallback) before the migration is applied,
// and silently upgrade to cross-device persistence the moment it is (Phase 5
// Part 12 — a walkthrough must never block product access).

import type { SupabaseClient } from '@supabase/supabase-js'

export interface WalkthroughState {
  pwaWalkthroughSeen: boolean
  productWalkthroughSeen: boolean
  source: 'db' | 'unavailable'
}

export async function getWalkthroughState(supabase: SupabaseClient, profileId: string): Promise<WalkthroughState> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('pwa_walkthrough_seen, product_walkthrough_seen')
      .eq('id', profileId)
      .single()
    if (error || !data) return { pwaWalkthroughSeen: false, productWalkthroughSeen: false, source: 'unavailable' }
    return {
      pwaWalkthroughSeen: Boolean(data.pwa_walkthrough_seen),
      productWalkthroughSeen: Boolean(data.product_walkthrough_seen),
      source: 'db',
    }
  } catch {
    return { pwaWalkthroughSeen: false, productWalkthroughSeen: false, source: 'unavailable' }
  }
}

export type WalkthroughType = 'pwa' | 'product'

export async function setWalkthroughSeen(
  supabase: SupabaseClient, profileId: string, type: WalkthroughType, seen: boolean,
): Promise<{ ok: boolean }> {
  try {
    const column = type === 'pwa' ? 'pwa_walkthrough_seen' : 'product_walkthrough_seen'
    const { error } = await supabase.from('profiles').update({ [column]: seen }).eq('id', profileId)
    return { ok: !error }
  } catch {
    return { ok: false }
  }
}
