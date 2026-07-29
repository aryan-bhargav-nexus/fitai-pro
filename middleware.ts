import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
// Deliberately importing only the pure constants file, not
// lib/services/policyAcceptance.ts — that file (via lib/error-logger.ts)
// pulls in lib/supabase/server.ts's next/headers-based cookies(), which is
// not usable from middleware's edge execution context. The read below is a
// small, intentional duplication of that service's logic for this reason.
import { hasAllCurrentPolicyAcceptances, type PolicyAcceptanceRecord } from '@/lib/privacy/policies'
// Same reasoning applies to product-context: it's a pure, dependency-free
// function specifically so it's safe to import here (edge runtime) as well
// as from server/client components — one shared post-auth destination rule
// instead of duplicating it per call site (Phase 1 separation).
// Edge-safe (no next/headers) — same reasoning as product-context.ts above.
import { resolveLoginRouting } from '@/lib/identity/multiProduct'
// Pure, dependency-free (only imports lib/billing/plans's constants) —
// edge-safe for the same reason policies.ts/product-context.ts already are.
import { hasFullIndividualEntitlement } from '@/lib/individual/trialState'
import { PAY_FIRST_LAUNCH_AT } from '@/lib/billing/plans'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const protectedPaths = ['/member-dashboard', '/gym-dashboard', '/admin', '/onboard', '/accept-policies', '/individual/app', '/individual/onboarding', '/choose-context']
  const isProtected = protectedPaths.some(p => request.nextUrl.pathname.startsWith(p))
  const isIndividualPath = request.nextUrl.pathname.startsWith('/individual/')

  if (!user && isProtected) {
    const url = request.nextUrl.clone()
    // Send an unauthenticated visitor to the login that matches the product
    // context of the route they were trying to reach, not always the Gym
    // one — this is the concrete fix for Phase 1's "no dead end" requirement.
    url.pathname = isIndividualPath ? '/individual/login' : '/login'
    return NextResponse.redirect(url)
  }

  // First-login policy gate (Phase 2.5B): any authenticated user reaching a
  // protected path without a recorded acceptance of the CURRENT policy
  // versions is sent to review them first — genuinely server-enforced (this
  // runs before any page code, not a client-side redirect), and covers
  // staff-provisioned accounts and pre-existing users equally, since neither
  // ever saw the self-signup checkbox. Never fabricates historical
  // acceptance — an existing user with no row on file is treated exactly
  // like a brand-new one.
  if (user && isProtected && !request.nextUrl.pathname.startsWith('/accept-policies')) {
    // Phase 6.6: is_primary disambiguates for a dual-context identity —
    // checked against their primary context's acceptance record, exactly
    // the single row this query already resolved to for every existing
    // (single-context) user before this migration.
    //
    // Phase 1C: profile + its policy_acceptances in ONE PostgREST round
    // trip (embedding the existing policy_acceptances.member_id -> profiles.id
    // FK) instead of two sequential queries — same predicate
    // (user_id + is_primary=true), same cardinality (.maybeSingle()), same
    // fail-open behavior on any query error: only `data` is destructured
    // below, exactly as the profile-only query always did, so a failed
    // request still yields `memberProfile = null` and skips this whole
    // block, same as before. A profile that resolves successfully with zero
    // policy_acceptances rows is NOT an error — PostgREST returns an empty
    // array for an embedded relation with no matches — and is correctly
    // treated as "not accepted" by hasAllCurrentPolicyAcceptances([]) below,
    // same outcome the old `count === 0` path produced.
    const { data: memberProfile } = await supabase
      .from('profiles')
      .select('id, policy_acceptances(policy_type, policy_version)')
      .eq('user_id', user.id)
      .eq('is_primary', true)
      .maybeSingle()
    if (memberProfile) {
      const acceptances = (memberProfile.policy_acceptances ?? []) as PolicyAcceptanceRecord[]
      if (!hasAllCurrentPolicyAcceptances(acceptances)) {
        const url = request.nextUrl.clone()
        url.pathname = '/accept-policies'
        url.searchParams.set('next', request.nextUrl.pathname)
        return NextResponse.redirect(url)
      }
    }
  }

  // Phase 2 Part 7/8/9/10 — pay-first direct-route protection. Applies ONLY
  // to Individual profiles created AT OR AFTER PAY_FIRST_LAUNCH_AT: an
  // account that predates this launch keeps behaving exactly as it did
  // before (legacy trial, legacy free-preview, or complimentary — Part 17/18
  // "do not silently migrate/break existing users"), whatever state it's
  // already in. A brand-new post-launch account without full entitlement
  // (not active, not complimentary, not in a legacy grace window) is sent to
  // /upgrade instead of ever reaching onboarding or the app shell — this is
  // the ONE central guard (Part 8's "do not create duplicated authorization
  // logic in every page"); individual pages never need their own copy of it.
  // Complimentary access (Part 9) bypasses this identically to a paid
  // subscriber — hasFullIndividualEntitlement already grants both the same
  // way, so no separate branch is needed here.
  const individualGatedPrefixes = ['/individual/onboarding', '/individual/app']
  // Escape hatch — reachable pre-payment so a person can still complete
  // checkout, manage/inspect their own account, or reach account-level
  // support/legal pages even before they're entitled.
  const individualGateAllowlist = ['/individual/app/subscription', '/individual/app/profile', '/individual/app/settings', '/individual/app/support', '/individual/app/privacy']
  const isIndividualGatedPath = individualGatedPrefixes.some(p => request.nextUrl.pathname.startsWith(p))
    && !individualGateAllowlist.some(p => request.nextUrl.pathname === p || request.nextUrl.pathname.startsWith(p + '/'))

  if (user && isIndividualGatedPath) {
    const { data: indProfile } = await supabase
      .from('profiles')
      .select('subscription_status, plan_tier, trial_ends_at, past_due_since, complimentary_expires_at, created_at, access_source')
      .eq('user_id', user.id)
      .eq('audience', 'individual')
      .maybeSingle()

    // access_source === 'free_preview' is the pre-existing, deliberately-free
    // /try 3-day-preview surface (Phase 2 does not touch it — see
    // app/api/signup-individual/route.ts) — structurally identical to a
    // pay-first signup that just hasn't paid, so it must be excluded
    // explicitly rather than by entitlement alone.
    if (indProfile && indProfile.access_source !== 'free_preview'
      && new Date(indProfile.created_at).getTime() >= new Date(PAY_FIRST_LAUNCH_AT).getTime()) {
      if (!hasFullIndividualEntitlement(indProfile)) {
        const url = request.nextUrl.clone()
        url.pathname = '/upgrade'
        url.search = ''
        return NextResponse.redirect(url)
      }
    }
  }

  // Phase 6.6 Part 4/22: `?link=1` marks arrival at /individual/login
  // specifically to add an Individual context to an already-authenticated
  // OTHER identity (see app/individual/signup/page.tsx's "account exists"
  // prompt) — exempted from the auto-redirect below so the page itself can
  // run its add-context flow instead of being bounced away first.
  const isLinkingFlow = request.nextUrl.pathname === '/individual/login' && request.nextUrl.searchParams.get('link') === '1'

  if (user && !isLinkingFlow && (request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/individual/login')) {
    // Phase 6.6 Part 9/10/11 — multi-context-aware login routing. Every
    // context this identity owns is resolved server-side (never trusts the
    // request); a single-context person routes exactly as
    // resolveHomeForProfile always routed them (zero behavior change). A
    // multi-context person routes to their last-used context if they have
    // one recorded, otherwise to the context chooser — never guessed from
    // profiles.audience alone.
    const { routing } = await resolveLoginRouting(supabase, user.id)
    const url = request.nextUrl.clone()
    if (routing.type === 'none') {
      // No profile row at all — fall through to whatever page-level
      // handling exists rather than redirecting into a dead end.
    } else {
      url.pathname = routing.type === 'chooser' ? '/choose-context' : routing.route
      url.search = ''
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
