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
