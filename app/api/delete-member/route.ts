import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'

export async function POST(req: NextRequest) {
  try {
    const { profileId } = await req.json()
    if (!profileId) {
      return NextResponse.json({ error: 'profileId is required' }, { status: 400 })
    }

    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createServiceClient()

    const { data: requester } = await supabase
      .from('profiles')
      .select('role, gym_id')
      .eq('user_id', requestingUser.id)
      .single()

    if (!requester || !['gym_owner', 'super_admin'].includes(requester.role)) {
      return NextResponse.json({ error: 'Only gym owners and admins can remove members' }, { status: 403 })
    }

    const { data: member } = await supabase
      .from('profiles')
      .select('id, user_id, gym_id, role')
      .eq('id', profileId)
      .single()

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }
    if (member.role !== 'member') {
      return NextResponse.json({ error: 'Cannot delete non-member accounts' }, { status: 403 })
    }
    if (requester.role === 'gym_owner' && member.gym_id !== requester.gym_id) {
      return NextResponse.json({ error: 'You can only remove members of your own gym' }, { status: 403 })
    }

    // Remove dependent data first, then the profile, then the auth user.
    await supabase.from('chat_messages').delete().eq('member_id', profileId)
    await supabase.from('plans').delete().eq('member_id', profileId)
    await supabase.from('inbody_reports').delete().eq('member_id', profileId)
    await supabase.from('profiles').delete().eq('id', profileId)
    if (member.user_id) {
      await supabase.auth.admin.deleteUser(member.user_id)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('delete-member', err, { severity: 'error' })
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
