// Single source of truth for current policy versions. Every place that
// needs to know "what version is current" (signup routes, the first-login
// gate, the acceptance service) reads from here — never hardcode a version
// string anywhere else.
//
// Versions are dated to match the "Last updated" text already shown on
// app/privacy/page.tsx and app/terms/page.tsx — bump BOTH the page copy and
// the corresponding entry here together when either document changes.

export type PolicyType = 'privacy' | 'terms'

export interface PolicyVersion {
  version: string
  effectiveDate: string
}

export const CURRENT_POLICY_VERSIONS: Record<PolicyType, PolicyVersion> = {
  privacy: { version: '2026-07', effectiveDate: '2026-07-01' },
  terms: { version: '2026-07', effectiveDate: '2026-07-01' },
}

export const POLICY_TYPES: PolicyType[] = ['privacy', 'terms']

export function isKnownPolicyType(value: string): value is PolicyType {
  return (POLICY_TYPES as string[]).includes(value)
}

export interface PolicyAcceptanceRecord {
  policy_type: string
  policy_version: string
}

// Pure, dependency-free — the exact "has this identity accepted BOTH
// current policies?" check, extracted so it can be unit-tested with plain
// arrays and shared by every caller that needs it (currently middleware's
// first-login policy gate). Deliberately explicit two-condition-AND rather
// than a row-count check: a row count can't distinguish "current privacy +
// current terms" from any other combination that happens to total 2+ rows
// (old privacy + current terms, two old rows, etc.) — this can't drift into
// that mistake because it names both policy types and both current versions
// directly, matching CURRENT_POLICY_VERSIONS exactly.
export function hasAllCurrentPolicyAcceptances(acceptances: PolicyAcceptanceRecord[]): boolean {
  const hasPrivacy = acceptances.some(a => a.policy_type === 'privacy' && a.policy_version === CURRENT_POLICY_VERSIONS.privacy.version)
  const hasTerms = acceptances.some(a => a.policy_type === 'terms' && a.policy_version === CURRENT_POLICY_VERSIONS.terms.version)
  return hasPrivacy && hasTerms
}
