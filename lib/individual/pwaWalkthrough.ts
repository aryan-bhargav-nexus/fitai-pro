// Vytal Individual — Phase 5 Part 9: the PWA/"Add to Home Screen" walkthrough
// trigger boundary.
//
// The intended final trigger (per the Phase 5 brief) is "first login after
// subscription/trial activation" — but entitlement/trial activation doesn't
// exist yet (that's Phase 6). Faking it now would mean either showing the
// walkthrough to someone who never activated anything, or silently wiring
// fake activation state — both explicitly out of scope.
//
// This function is the ONE place that decision lives. Today it uses the
// only real, honest signal available: onboarding is complete (a person has
// a working account and a generated plan) and they haven't seen the
// walkthrough yet. When Phase 6 ships real entitlement/trial activation, it
// should change ONLY the condition inside this function (e.g. add
// `&& profile.entitlement_activated_at != null`) — every call site
// (PwaWalkthroughTrigger.tsx) is already wired to whatever this returns, so
// no other file needs to change.
export interface WalkthroughEligibilityProfile {
  onboarding_complete?: boolean | null
}

export function shouldShowPwaWalkthrough(profile: WalkthroughEligibilityProfile, alreadySeen: boolean): boolean {
  if (alreadySeen) return false
  return Boolean(profile.onboarding_complete)
}
