// Vytal — Phase 6.6 multi-product identity helpers. Server-side (touches
// the database) — not edge-safe, unlike lib/product-context.ts's pure
// routing logic, which this module builds on top of.

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  type ProfileContext, type ContextRoutingOption, resolveHomeForContexts, type MultiContextRouting,
  productContextForAudience, resolveHomeForProfile,
} from '@/lib/product-context'

// Every product-context row this identity owns. Uses the get_my_profile_contexts()
// SQL function (supabase/multi-product-identity.sql) so this always reflects
// the same is_primary-ordered set the RLS-facing SQL functions use — one
// definition of "my contexts," not two that could drift apart.
export async function getMyProfileContexts(supabase: SupabaseClient): Promise<ProfileContext[]> {
  const { data, error } = await supabase.rpc('get_my_profile_contexts')
  if (error || !data) return []
  return data as ProfileContext[]
}

// The Individual-audience row specifically, regardless of whether it's this
// person's primary or secondary context. Individual-specific code (the app
// layout, entitlement checks, VYRA) must use this — never the ambiguous
// "the" profile — so a Gym-primary dual-context person still reaches their
// real Individual data (Phase 6.6 Part 12/13).
export async function getIndividualProfile(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .eq('audience', 'individual')
    .maybeSingle()
  return data
}

export async function getLastUsedContext(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('user_context_preferences')
    .select('last_context')
    .eq('user_id', userId)
    .maybeSingle()
  return data?.last_context ?? null
}

// `last_context` stores a stable, human-meaningless key (profile id would
// be ideal, but the preferences table is intentionally not FK'd to a
// specific profiles.id — a profile can be deleted/recreated without losing
// the person's coarse "I usually go to Individual" preference). We store
// the PRODUCT CONTEXT string ('individual' | 'gym' | ...), and resolve it
// back to a specific profile id at read time via getMyProfileContexts().
export async function setLastUsedContext(supabase: SupabaseClient, userId: string, context: string): Promise<void> {
  await supabase.from('user_context_preferences').upsert(
    { user_id: userId, last_context: context, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  )
}

export interface RoutingResult {
  routing: MultiContextRouting
  contexts: ProfileContext[]
}

// The one function login routing (middleware, /login, /individual/login)
// should call. Resolves ALL of a person's contexts server-side, applies
// their last-used PRODUCT CONTEXT (not a raw profile id — see
// setLastUsedContext) as a hint, and returns a routing decision. Never
// trusts anything from the request itself.
export async function resolveLoginRouting(supabase: SupabaseClient, userId: string): Promise<RoutingResult> {
  const contexts = await getMyProfileContexts(supabase)
  if (contexts.length <= 1) return { routing: resolveHomeForContexts(contexts), contexts }

  const lastContext = await getLastUsedContext(supabase, userId)
  const lastProfile = lastContext ? contexts.find(c => productContextForAudience(c.audience) === lastContext) : undefined
  return { routing: resolveHomeForContexts(contexts, lastProfile?.id), contexts }
}

export interface ContextLabel extends ContextRoutingOption {
  label: string
  sublabel: string
}

// Human-readable labels for the Product Switcher / context chooser /
// Account Settings panel — never exposes role/audience/gym_id literals
// (Phase 6.6 Part 19/20). Needs gym names, so it's a DB call, not part of
// the pure routing logic above.
export async function labelContexts(supabase: SupabaseClient, contexts: ProfileContext[]): Promise<ContextLabel[]> {
  const gymIds = Array.from(new Set(contexts.filter(c => c.gym_id).map(c => c.gym_id as string)))
  const gymNames = new Map<string, string>()
  if (gymIds.length) {
    const { data: gyms } = await supabase.from('gyms').select('id, name, type').in('id', gymIds)
    for (const g of gyms || []) gymNames.set(g.id, g.name)
  }

  return contexts.map(ctx => {
    const productContext = productContextForAudience(ctx.audience)
    const route = resolveHomeForProfile(ctx)
    if (productContext === 'individual') {
      return { profileId: ctx.id, productContext, route, label: 'Personal', sublabel: 'Vytal Individual' }
    }
    const orgName = ctx.gym_id ? gymNames.get(ctx.gym_id) : null
    const sublabel = ctx.audience === 'trainer' ? 'Personal Trainer' : ctx.audience === 'academy' ? 'Academy' : ctx.role === 'gym_owner' ? 'Owner' : 'Member'
    return { profileId: ctx.id, productContext, route, label: orgName || 'Your Gym', sublabel }
  })
}

// Re-exported for callers that only need the pure routing function.
export { resolveHomeForProfile } from '@/lib/product-context'
export type { ProfileContext, MultiContextRouting }
