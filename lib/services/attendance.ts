import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import { getVisibleMemberIds, canAccessMemberRow, type CallerProfile } from './permissions'

const todayUtc = () => new Date().toISOString().slice(0, 10) // YYYY-MM-DD (UTC)

export type CheckInStatus = 'none' | 'pending' | 'approved'

// A member asks to check in. Creates a PENDING request unless one already
// exists (pending or approved) for today.
export async function requestCheckIn(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string,
): Promise<{ success: boolean; status?: CheckInStatus; error?: string }> {
  const today = todayUtc()

  const { data: existing } = await supabase
    .from('attendance_logs')
    .select('id, status')
    .eq('member_id', memberId)
    .eq('check_in_date', today)
    .in('status', ['pending', 'approved'])
    .order('status', { ascending: true }) // 'approved' < 'pending' alphabetically
    .limit(1)
    .maybeSingle()

  if (existing?.status === 'approved') return { success: true, status: 'approved' }
  if (existing?.status === 'pending') return { success: true, status: 'pending' }

  const { error } = await supabase.from('attendance_logs').insert({
    member_id: memberId,
    gym_id: gymId,
    method: 'request',
    status: 'pending',
  })

  if (error) {
    if (error.code === '23505') return { success: true, status: 'approved' } // already approved today
    await logError('attendance:requestCheckIn', error, { severity: 'error', memberId })
    return { success: false, error: "Couldn't submit your check-in. Please try again." }
  }
  return { success: true, status: 'pending' }
}

// Today's check-in status for a member.
export async function getTodayStatus(supabase: SupabaseClient, memberId: string): Promise<CheckInStatus> {
  const { data } = await supabase
    .from('attendance_logs')
    .select('status')
    .eq('member_id', memberId)
    .eq('check_in_date', todayUtc())
    .in('status', ['pending', 'approved'])
    .order('status', { ascending: true })
    .limit(1)
    .maybeSingle()
  return (data?.status as CheckInStatus) || 'none'
}

// Staff view: a gym's pending requests, oldest first, with member names.
// Trainer Assignment: `staff` scopes this to members that trainer can
// actually see (assigned + general) — a gym_owner/super_admin caller sees
// every pending request in the gym, unchanged from before.
export async function listPendingCheckIns(
  supabase: SupabaseClient,
  gymId: string,
  staff: CallerProfile,
): Promise<Array<{ id: string; member_id: string; name: string; requested_at: string }>> {
  const { data } = await supabase
    .from('attendance_logs')
    .select('id, member_id, check_in_at, profiles!attendance_logs_member_id_fkey(name)')
    .eq('gym_id', gymId)
    .eq('status', 'pending')
    .order('check_in_at', { ascending: true })

  const visibleMemberIds = await getVisibleMemberIds(supabase, staff)
  const rows = (data || []) as any[]
  const visible = visibleMemberIds === 'all'
    ? rows
    : rows.filter(r => (visibleMemberIds as string[]).includes(r.member_id))

  return visible.map((r: any) => ({
    id: r.id,
    member_id: r.member_id,
    name: r.profiles?.name || 'Member',
    requested_at: r.check_in_at,
  }))
}

// Staff approves/rejects a pending request. On approve, returns member+gym so
// the caller can run streak/badge/score side effects.
// Trainer Assignment: `staff` must be able to see the request's member
// (assigned or general) — a trainer cannot review another trainer's
// assigned member's check-in, even within the same gym.
export async function reviewCheckIn(
  supabase: SupabaseClient,
  requestId: string,
  staff: CallerProfile,
  gymId: string,
  decision: 'approve' | 'reject',
): Promise<{
  success: boolean
  approved?: boolean
  memberId?: string
  checkInDate?: string
  method?: string
  error?: string
}> {
  const { data: reqRow } = await supabase
    .from('attendance_logs')
    .select('id, member_id, gym_id, status, check_in_date, method')
    .eq('id', requestId)
    .maybeSingle()

  if (!reqRow) return { success: false, error: 'Request not found' }
  if (reqRow.gym_id !== gymId) return { success: false, error: 'Request is for a different gym' }
  if (reqRow.status !== 'pending') return { success: false, error: 'This request was already reviewed' }

  if (staff.role !== 'super_admin') {
    const { data: memberRow } = await supabase
      .from('profiles')
      .select('gym_id, role, assigned_trainer_id')
      .eq('id', reqRow.member_id)
      .maybeSingle()
    if (!memberRow || !canAccessMemberRow(staff, memberRow as any)) {
      return { success: false, error: 'Forbidden' }
    }
  }

  const patch = {
    status: decision === 'approve' ? 'approved' : 'rejected',
    approved_by: staff.id,
    reviewed_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('attendance_logs').update(patch).eq('id', requestId)

  if (error) {
    // Member already has an approved check-in today — treat as done.
    if (error.code === '23505' && decision === 'approve') {
      return { success: true, approved: true, memberId: reqRow.member_id, checkInDate: reqRow.check_in_date, method: reqRow.method }
    }
    await logError('attendance:reviewCheckIn', error, { severity: 'error', memberId: reqRow.member_id })
    return { success: false, error: "Couldn't process this check-in review. Please try again." }
  }
  return {
    success: true,
    approved: decision === 'approve',
    memberId: reqRow.member_id,
    checkInDate: reqRow.check_in_date,
    method: reqRow.method,
  }
}

// Stats now count only APPROVED check-ins.
export async function getAttendanceStats(
  supabase: SupabaseClient,
  memberId: string,
  daysBack = 30,
): Promise<{ totalCheckins: number; checkinDates: string[] }> {
  const since = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString()
  const { data } = await supabase
    .from('attendance_logs')
    .select('check_in_at')
    .eq('member_id', memberId)
    .eq('status', 'approved')
    .gte('check_in_at', since)
    .order('check_in_at', { ascending: false })

  const dates = (data || []).map((r: { check_in_at: string }) => r.check_in_at.slice(0, 10))
  return { totalCheckins: dates.length, checkinDates: dates }
}

export async function checkedInToday(supabase: SupabaseClient, memberId: string): Promise<boolean> {
  const { data } = await supabase
    .from('attendance_logs')
    .select('id')
    .eq('member_id', memberId)
    .eq('status', 'approved')
    .eq('check_in_date', todayUtc())
    .limit(1)
    .maybeSingle()
  return !!data
}
