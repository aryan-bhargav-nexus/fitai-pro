import type { SupabaseClient } from '@supabase/supabase-js'

const QR_TTL_MS = 60_000 // 60 seconds

export async function generateQRToken(supabase: SupabaseClient, gymId: string): Promise<string> {
  const expiresAt = new Date(Date.now() + QR_TTL_MS).toISOString()
  const { data, error } = await supabase
    .from('qr_tokens')
    .insert({ gym_id: gymId, expires_at: expiresAt })
    .select('id')
    .single()
  if (error || !data) throw new Error('Failed to generate QR token: ' + (error?.message ?? 'no data'))
  return data.id as string
}

export async function validateQRToken(
  supabase: SupabaseClient,
  tokenId: string,
): Promise<{ valid: boolean; gymId?: string; reason?: string }> {
  const { data, error } = await supabase
    .from('qr_tokens')
    .select('id, gym_id, expires_at')
    .eq('id', tokenId)
    .single()

  if (error || !data) return { valid: false, reason: 'Token not found' }
  if (new Date(data.expires_at as string) < new Date()) return { valid: false, reason: 'QR code has expired — ask staff to refresh' }
  return { valid: true, gymId: data.gym_id as string }
}

export async function recordAttendance(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string,
  method: 'qr' | 'manual',
  qrTokenId?: string,
): Promise<{ success: boolean; alreadyCheckedIn?: boolean; error?: string }> {
  const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD

  // Check if already checked in today
  const { data: existing } = await supabase
    .from('attendance_logs')
    .select('id')
    .eq('member_id', memberId)
    .gte('check_in_at', `${today}T00:00:00Z`)
    .lt('check_in_at', `${today}T23:59:59Z`)
    .limit(1)
    .single()

  if (existing) return { success: true, alreadyCheckedIn: true }

  const { error } = await supabase.from('attendance_logs').insert({
    member_id: memberId,
    gym_id: gymId,
    method,
    qr_token_id: qrTokenId ?? null,
  })

  if (error) {
    // Unique constraint violation = already checked in (race condition)
    if (error.code === '23505') return { success: true, alreadyCheckedIn: true }
    return { success: false, error: error.message }
  }

  return { success: true }
}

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
    .gte('check_in_at', since)
    .order('check_in_at', { ascending: false })

  const dates = (data || []).map((r: { check_in_at: string }) => r.check_in_at.slice(0, 10))
  return { totalCheckins: dates.length, checkinDates: dates }
}

export async function checkedInToday(supabase: SupabaseClient, memberId: string): Promise<boolean> {
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await supabase
    .from('attendance_logs')
    .select('id')
    .eq('member_id', memberId)
    .gte('check_in_at', `${today}T00:00:00Z`)
    .limit(1)
    .single()
  return !!data
}
