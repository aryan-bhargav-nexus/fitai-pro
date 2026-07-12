import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import { CURRENT_POLICY_VERSIONS, POLICY_TYPES, type PolicyType } from '@/lib/privacy/policies'

export type AcceptanceSource = 'self_signup' | 'organisation_signup' | 'first_login' | 'policy_update'

export interface AcceptanceStatus {
  privacy: boolean
  terms: boolean
  allCurrent: boolean
}

export type RecordResult = { ok: true } | { ok: false; error: string }

/**
 * Records acceptance of the CURRENT version of every policy type in one
 * call — matches the product's own UX (one checkbox covers both documents).
 * Idempotent: a retry for a version already on file is a silent no-op via
 * the DB's unique (member_id, policy_type, policy_version) constraint, not
 * an error. Never called with a client-supplied version or timestamp —
 * both are always resolved server-side from CURRENT_POLICY_VERSIONS / now().
 */
export async function recordAcceptance(
  supabase: SupabaseClient,
  memberId: string,
  source: AcceptanceSource,
): Promise<RecordResult> {
  if (!memberId) return { ok: false, error: 'memberId is required' }

  const rows = POLICY_TYPES.map(policyType => ({
    member_id: memberId,
    policy_type: policyType,
    policy_version: CURRENT_POLICY_VERSIONS[policyType].version,
    source,
  }))

  const { error } = await supabase
    .from('policy_acceptances')
    .upsert(rows, { onConflict: 'member_id,policy_type,policy_version', ignoreDuplicates: true })

  if (error) {
    await logError('policy-acceptance:record', error.message, { severity: 'error', context: { memberId, source } })
    return { ok: false, error: error.message }
  }
  return { ok: true }
}

/** Whether `memberId` has accepted the CURRENT version of each policy type. */
export async function getAcceptanceStatus(supabase: SupabaseClient, memberId: string): Promise<AcceptanceStatus> {
  const { data } = await supabase
    .from('policy_acceptances')
    .select('policy_type, policy_version')
    .eq('member_id', memberId)

  const accepted = new Set((data ?? []).map((r: { policy_type: string; policy_version: string }) => `${r.policy_type}:${r.policy_version}`))

  const status = {} as Record<PolicyType, boolean>
  for (const type of POLICY_TYPES) {
    status[type] = accepted.has(`${type}:${CURRENT_POLICY_VERSIONS[type].version}`)
  }

  return { privacy: status.privacy, terms: status.terms, allCurrent: status.privacy && status.terms }
}
