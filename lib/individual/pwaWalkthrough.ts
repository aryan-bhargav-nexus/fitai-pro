// Vytal Individual — Phase 5 Part 9 / Phase 6 Part 19: the PWA/"Add to Home
// Screen" walkthrough trigger boundary.
//
// Phase 5 built this against the only real signal available at the time
// (onboarding complete), explicitly flagging that the intended final trigger
// — first login after trial or paid entitlement activation — would need
// Phase 6's billing work to exist first. It now does: the caller derives
// `entitlementActive` from the server-authoritative, webhook-confirmed
// `subscription_status` ('trialing' or 'active' — see
// lib/individual/subscriptionWebhookLogic.ts) and passes it in here, never
// a client-claimed flag.
//
// This is still the ONE place this decision lives — every call site
// (PwaWalkthroughTrigger.tsx, ProductTourProvider.tsx) is wired to whatever
// this returns, so a future change (e.g. a new post-trial state should also
// qualify) only ever touches this function.
export function shouldShowPwaWalkthrough(
  eligibility: { onboardingComplete: boolean; entitlementActive: boolean },
  alreadySeen: boolean,
): boolean {
  if (alreadySeen) return false
  return eligibility.onboardingComplete && eligibility.entitlementActive
}
