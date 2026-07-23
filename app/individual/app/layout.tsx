import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveHomeForContexts } from '@/lib/product-context'
import { getIndividualProfile, getMyProfileContexts, labelContexts, type ProfileContext } from '@/lib/identity/multiProduct'
import { hasFullIndividualEntitlement } from '@/lib/individual/trialState'
import IndividualShell from '@/components/individual-app/IndividualShell'

// The Vytal Individual application shell — Phase 1 Part 5/6. Server-side
// auth + product-context guard runs on every request under /individual/app,
// as defense in depth alongside middleware.ts: an authenticated Gym owner,
// trainer, or gym-managed member who reaches this URL (old bookmark, typed
// link, shared link) is redirected to their real product context rather than
// ever being shown Individual UI or Individual data.
//
// Phase 6.6 Part 12/13: resolves the Individual-AUDIENCE-SPECIFIC profile
// row directly (getIndividualProfile), not "whichever row is primary" —
// a dual-context person whose PRIMARY identity is Gym (the common case:
// existing Gym member who added Individual second) must still reach their
// real Individual data here, not be bounced to /gym-dashboard the way the
// old single-profile resolveHomeForProfile() lookup would have done.
export default async function IndividualAppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()

  // Phase 1B: getMyProfileContexts() calls supabase.rpc('get_my_profile_contexts')
  // with no arguments — the underlying SQL function resolves identity via
  // auth.uid() from the session JWT already present on `supabase`, so it has
  // no JS-level dependency on auth.getUser()'s result. Started here,
  // concurrently with auth verification, instead of sequenced after it.
  // `.catch()` is attached immediately: if this identity turns out to be
  // unauthenticated (or onboarding-incomplete) below, we redirect WITHOUT
  // ever awaiting this promise, and it must never surface as an unhandled
  // rejection — getMyProfileContexts() already treats its own errors as "no
  // contexts" ([]) internally, this is an extra layer of safety on top of
  // an already-safe function, not a substitute for it.
  const contextsPromise: Promise<ProfileContext[]> = getMyProfileContexts(supabase).catch(() => [])

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/individual/login')

  const profile = await getIndividualProfile(supabase, user.id)

  if (!profile) {
    // This identity has no Individual context at all. Never silently
    // create one here (that's an explicit action — /individual "Get
    // Started" or /api/individual/add-context, Phase 6.6 Part 4) — send
    // them to whatever real context they DO have, or to login if they
    // somehow have none. Reuses the same in-flight request started above
    // instead of firing a second one.
    const contexts = await contextsPromise
    const routing = resolveHomeForContexts(contexts)
    redirect(routing.type === 'none' ? '/individual/login' : routing.type === 'single' ? routing.route : '/choose-context')
  }

  if (!profile.onboarding_complete) {
    redirect('/individual/onboarding')
  }

  // Phase 6 Part 19, reconciled by Phase 7 Part 2/13: both walkthroughs'
  // automatic first-run sequence waits for real, webhook-confirmed
  // trial/paid activation — never just onboarding completion. Uses the same
  // authoritative entitlement check VYRA and BCA/regeneration caps use
  // (hasFullIndividualEntitlement), so a trial whose trial_ends_at has
  // already passed — but whose subscription_status hasn't yet been flipped
  // by the conversion webhook — no longer incorrectly reads as "entitled"
  // here either.
  const entitlementActive = hasFullIndividualEntitlement(profile)

  // Phase 6.6 Part 8 — only labeled when there's more than one context to
  // switch between. The request itself has been in flight since the top of
  // this function (overlapping with auth+profile resolution above), so this
  // just awaits what's very likely already resolved.
  const allContexts = await contextsPromise
  const switcherOptions = allContexts.length > 1 ? await labelContexts(supabase, allContexts) : []

  return (
    <IndividualShell
      name={profile.name}
      email={profile.email}
      onboardingComplete={Boolean(profile.onboarding_complete)}
      entitlementActive={entitlementActive}
      switcherOptions={switcherOptions}
      currentProfileId={profile.id}
    >
      {children}
    </IndividualShell>
  )
}
