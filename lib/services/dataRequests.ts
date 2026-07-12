import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'

export type DataRequestType = 'access_export' | 'correction' | 'deletion' | 'consent_withdrawal'
export type DataRequestStatus = 'pending' | 'in_progress' | 'completed' | 'rejected'

export interface DataRequestRow {
  id: string
  member_id: string
  gym_id: string | null
  request_type: DataRequestType
  status: DataRequestStatus
  member_note: string | null
  resolution_note: string | null
  submitted_at: string
  resolved_at: string | null
}

export type CreateRequestResult =
  | { ok: true; request: DataRequestRow; alreadyOpen: boolean }
  | { ok: false; error: string }

const MEMBER_NOTE_MAX_LENGTH = 1000

/**
 * Creates a data-rights request for the caller's own account. Idempotent
 * against the DB's partial unique index (one open request per type per
 * member) — a duplicate submission returns the existing open request
 * rather than erroring or creating a second one.
 */
export async function createDataRequest(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string | null,
  requestType: DataRequestType,
  memberNote?: string | null,
): Promise<CreateRequestResult> {
  if (!memberId) return { ok: false, error: 'memberId is required' }

  const note = memberNote ? memberNote.slice(0, MEMBER_NOTE_MAX_LENGTH) : null

  const { data, error } = await supabase
    .from('member_data_requests')
    .insert({ member_id: memberId, gym_id: gymId, request_type: requestType, member_note: note, status: 'pending' })
    .select()
    .single()

  if (!error) return { ok: true, request: data as DataRequestRow, alreadyOpen: false }

  if (error.code === '23505') {
    const { data: existing } = await supabase
      .from('member_data_requests')
      .select('*')
      .eq('member_id', memberId)
      .eq('request_type', requestType)
      .in('status', ['pending', 'in_progress'])
      .maybeSingle()
    if (existing) return { ok: true, request: existing as DataRequestRow, alreadyOpen: true }
    return { ok: false, error: 'A duplicate request exists but could not be read back' }
  }

  await logError('data-requests:create', error.message, { severity: 'error', context: { memberId, requestType } })
  return { ok: false, error: error.message }
}

export async function listMemberDataRequests(supabase: SupabaseClient, memberId: string): Promise<DataRequestRow[]> {
  const { data } = await supabase
    .from('member_data_requests')
    .select('*')
    .eq('member_id', memberId)
    .order('submitted_at', { ascending: false })
  return (data as DataRequestRow[] | null) ?? []
}
