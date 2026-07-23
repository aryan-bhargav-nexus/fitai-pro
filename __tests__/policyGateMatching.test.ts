import { describe, it, expect } from 'vitest'
import { hasAllCurrentPolicyAcceptances, CURRENT_POLICY_VERSIONS } from '@/lib/privacy/policies'

// Phase 1C — the exact policy-gate matching logic middleware.ts now runs
// against an embedded PostgREST result, tested here as plain arrays with no
// Supabase/middleware mocking at all. Mirrors the correctness matrix
// (scenarios A-H) proven live against the real backend for this turn.
describe('hasAllCurrentPolicyAcceptances — Phase 1C policy gate', () => {
  const CURRENT_PRIVACY = CURRENT_POLICY_VERSIONS.privacy.version
  const CURRENT_TERMS = CURRENT_POLICY_VERSIONS.terms.version
  const OLD_VERSION = '2025-01'

  it('A. both current policies accepted -> true', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: CURRENT_PRIVACY },
      { policy_type: 'terms', policy_version: CURRENT_TERMS },
    ])).toBe(true)
  })

  it('B. current privacy only -> false', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: CURRENT_PRIVACY },
    ])).toBe(false)
  })

  it('C. current terms only -> false', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'terms', policy_version: CURRENT_TERMS },
    ])).toBe(false)
  })

  it('D. neither -> false (empty array, not an error)', () => {
    expect(hasAllCurrentPolicyAcceptances([])).toBe(false)
  })

  it('E. old privacy + current terms -> false', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: OLD_VERSION },
      { policy_type: 'terms', policy_version: CURRENT_TERMS },
    ])).toBe(false)
  })

  it('F. current privacy + old terms -> false', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: CURRENT_PRIVACY },
      { policy_type: 'terms', policy_version: OLD_VERSION },
    ])).toBe(false)
  })

  it('G. old privacy + old terms -> false', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: OLD_VERSION },
      { policy_type: 'terms', policy_version: OLD_VERSION },
    ])).toBe(false)
  })

  it('H. current policies plus historical rows on file -> true (extra rows never hurt)', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: OLD_VERSION },
      { policy_type: 'privacy', policy_version: CURRENT_PRIVACY },
      { policy_type: 'terms', policy_version: OLD_VERSION },
      { policy_type: 'terms', policy_version: CURRENT_TERMS },
    ])).toBe(true)
  })

  it('never reduces to a bare row-count check — two rows of the SAME type never satisfy it', () => {
    expect(hasAllCurrentPolicyAcceptances([
      { policy_type: 'privacy', policy_version: CURRENT_PRIVACY },
      { policy_type: 'privacy', policy_version: OLD_VERSION },
    ])).toBe(false)
  })
})
