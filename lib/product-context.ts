// Single source of truth for "which product does this identity belong to,
// and where should they land after auth." Phase 1 of the Vytal Individual /
// Vytal Gym separation (see docs/product/phase-0.2, Section 2 — Identity).
//
// Pure and dependency-free on purpose: it must be safe to import from
// middleware (edge runtime, no next/headers), server components, and client
// components alike, so there is exactly one place this branching logic lives
// instead of the four independent copies the Phase 1 audit found
// (middleware.ts, app/login/page.tsx, app/member-dashboard/page.tsx,
// app/gym-dashboard/page.tsx).
//
// `audience` is the existing profiles.audience column ('gym' | 'academy' |
// 'trainer' | 'individual'). It is a superset of ProductContext because
// academy/trainer/gym are all facets of the Gym product context today.

export type ProductContext = 'individual' | 'gym'

export interface ProfileForRouting {
  role: string
  audience?: string | null
  onboarding_complete: boolean
}

export function productContextForAudience(audience?: string | null): ProductContext {
  return audience === 'individual' ? 'individual' : 'gym'
}

// Server-authoritative post-auth destination. Never trust a client-supplied
// "next" for this decision — always derive it from the profile row.
//
// Phase 6.6 note: unchanged, and deliberately kept as the single-profile
// resolver — every existing call site that has exactly one profiles row
// (which, per the multi-product-identity migration, is every account until
// it explicitly gains a second context) continues to route through this
// function with zero behavior change. Multi-context routing is a separate,
// additive function below (resolveHomeForContexts) — this one is not
// replaced, because most of the codebase legitimately only ever has one
// profile row to reason about.
export function resolveHomeForProfile(profile: ProfileForRouting): string {
  if (profile.role === 'super_admin') return '/admin'
  if (profile.role === 'gym_owner' || profile.role === 'trainer') return '/gym-dashboard'
  if (!profile.onboarding_complete) {
    // Individual gets its own dedicated onboarding (Phase 2) — the Gym
    // product's /onboard wizard is untouched for everyone else.
    return productContextForAudience(profile.audience) === 'individual' ? '/individual/onboarding' : '/onboard'
  }
  return productContextForAudience(profile.audience) === 'individual' ? '/individual/app' : '/member-dashboard'
}

// ============================================================
// Phase 6.6 — Multi-Product Identity
// ============================================================
// A single auth identity may now own more than one `profiles` row (one per
// product context: 'individual', 'gym', 'academy', 'trainer' — see
// supabase/multi-product-identity.sql). This section is the pure routing
// logic over that SET of rows; it never queries the database itself (kept
// edge-safe, like the rest of this file) — callers fetch the rows via
// get_my_profile_contexts() (or an equivalent query) and pass them in.

export interface ProfileContext {
  id: string
  audience: string
  role: string
  gym_id: string | null
  is_primary: boolean
  onboarding_complete: boolean
}

export interface ContextRoutingOption {
  profileId: string
  productContext: ProductContext
  route: string
}

function routeForContext(ctx: ProfileContext): ContextRoutingOption {
  return { profileId: ctx.id, productContext: productContextForAudience(ctx.audience), route: resolveHomeForProfile(ctx) }
}

export type MultiContextRouting =
  | { type: 'none' } // no profile row at all — caller should send to signup/login
  | { type: 'single'; route: string }
  | { type: 'chooser'; options: ContextRoutingOption[] } // 2+ contexts, no valid last-used hint
  | { type: 'last_used'; route: string; options: ContextRoutingOption[] } // 2+ contexts, route directly, but the option list is still available (e.g. for a switcher)

// Server-authoritative. `lastUsedProfileId`, if provided, is ONLY ever used
// as a hint to pick among the person's OWN already-validated contexts — it
// is never trusted as authorization for a context the person doesn't
// actually own (Phase 6.6 Part 10): the option is only honored if it's
// found in `contexts`, which the caller must have already fetched
// server-side, scoped to `auth.uid()`.
//
// Session 3, Part 5 — `preferredContext` is an entry-point hint (e.g. "this
// login attempt came in through /login, the Gym product's own door"), never
// authorization: it only picks among `contexts` the person already owns, and
// an explicit `lastUsedProfileId` still wins over it (a person's own stored
// preference outranks which door they happened to use today). Only
// consulted when there's no unambiguous single context and no matching
// last-used hint — never overrides `is_primary`, which this function never
// reads at all.
export function resolveHomeForContexts(
  contexts: ProfileContext[],
  lastUsedProfileId?: string | null,
  preferredContext?: ProductContext,
): MultiContextRouting {
  if (contexts.length === 0) return { type: 'none' }
  if (contexts.length === 1) return { type: 'single', route: resolveHomeForProfile(contexts[0]) }

  const options = contexts.map(routeForContext)
  if (lastUsedProfileId) {
    const match = options.find(o => o.profileId === lastUsedProfileId)
    if (match) return { type: 'last_used', route: match.route, options }
  }
  if (preferredContext) {
    const match = options.find(o => o.productContext === preferredContext)
    if (match) return { type: 'last_used', route: match.route, options }
  }
  return { type: 'chooser', options }
}
