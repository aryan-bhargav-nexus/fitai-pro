// Vytal Individual — launch-phase plan-selection persistence (Part
// "PLAN SELECTION PERSISTENCE"). Pure resolution logic only: given a
// candidate tier key from the URL and/or client storage, and the set of
// keys that actually exist server-side, decide which one (if any) to
// pre-select. This is a UI convenience default ONLY — it never determines
// price or entitlement. The server independently resolves tier/price/
// Razorpay plan from lib/billing/plans.ts on every checkout call; nothing
// here is ever trusted as billing truth.

/** Resolves the tier to pre-select, preferring an explicit URL param over a
 *  previously-stored choice, and only ever returning a key that's actually
 *  in `validKeys` — an unrecognised or tampered value falls through to
 *  `fallback` rather than ever being trusted as-is. */
export function resolveInitialTier(
  urlParam: string | null | undefined,
  storedValue: string | null | undefined,
  validKeys: readonly string[],
  fallback: string,
): string {
  if (urlParam && validKeys.includes(urlParam)) return urlParam
  if (storedValue && validKeys.includes(storedValue)) return storedValue
  return fallback
}

export const INDIVIDUAL_TIER_STORAGE_KEY = 'vytal_individual_selected_tier'
