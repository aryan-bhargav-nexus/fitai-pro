import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'

// Self-service only — the caller's own completed check-ins, newest first.
export async function GET() {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = createServiceClient()
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const { data, error } = await supabase
      .from('weekly_checkins')
      .select('id, completed_at, energy_score, recovery_score, soreness_score, workout_difficulty_score, nutrition_adherence_score, optional_note')
      .eq('member_id', profile.id)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(12)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ history: data ?? [] })
  } catch (err) {
    await logError('checkins:history', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
