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
