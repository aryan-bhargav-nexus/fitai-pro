import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendWelcomeEmail } from '@/lib/resend'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

const INACTIVITY_DAYS = 7

// This endpoint is called by a cron job (e.g. Supabase Edge Function or Vercel Cron)
// Secured by a shared secret to prevent unauthorized calls
export async function POST(req: NextRequest) {
  const cronSecret = req.headers.get('x-cron-secret')
  if (!cronSecret || cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const cutoff = new Date(Date.now() - INACTIVITY_DAYS * 24 * 60 * 60 * 1000).toISOString()

  // Get all active members
  const { data: members } = await supabase
    .from('profiles')
    .select('id, name, user_id, gym_id, onboarding_complete')
    .eq('role', 'member')
    .eq('onboarding_complete', true)

  if (!members || members.length === 0) {
    return NextResponse.json({ checked: 0, notified: 0 })
  }

  type Member = { id: string; name: string; user_id: string; gym_id: string | null; onboarding_complete: boolean }
  const memberIds = (members as Member[]).map(m => m.id)

  // Find members who checked in within cutoff
  const { data: recentLogs } = await supabase
    .from('attendance_logs')
    .select('member_id')
    .in('member_id', memberIds)
    .gte('check_in_at', cutoff)

  const recentMemberIds = new Set((recentLogs || []).map((l: { member_id: string }) => l.member_id))
  const inactiveMembers = (members as Member[]).filter(m => !recentMemberIds.has(m.id))

  let notified = 0
  const errors: string[] = []

  for (const member of inactiveMembers) {
    // Get auth user email
    const { data: authUser } = await supabase.auth.admin.getUserById(member.user_id)
    if (!authUser?.user?.email) continue

    const alreadyNotified = await wasRecentlyNotified(member.id)
    if (alreadyNotified) continue

    try {
      await sendWelcomeEmail(authUser.user.email, member.name, '', '')
      // Record the notification event so we don't spam
      await supabase.from('member_events').insert({
        member_id: member.id,
        gym_id: member.gym_id ?? null,
        event_type: 'inactivity.notified',
        event_data: { days_inactive: INACTIVITY_DAYS, notified_at: new Date().toISOString() },
      })
      notified++
    } catch (err: unknown) {
      errors.push(`${member.id}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return NextResponse.json({
    checked: members.length,
    inactive: inactiveMembers.length,
    notified,
    errors: errors.length > 0 ? errors : undefined,
  })
}

async function wasRecentlyNotified(memberId: string): Promise<boolean> {
  const sevenDaysAgo = new Date(Date.now() - INACTIVITY_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data } = await supabase
    .from('member_events')
    .select('id')
    .eq('member_id', memberId)
    .eq('event_type', 'inactivity.notified')
    .gte('created_at', sevenDaysAgo)
    .limit(1)
    .single()
  return !!data
}
