import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export async function POST(req: NextRequest) {
  try {
    const { name, email, gymId } = await req.json()

    if (!name || !email || !gymId) {
      return NextResponse.json({ error: 'name, email, and gymId are required' }, { status: 400 })
    }

    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Throttle member creation: 60/owner/hour.
    if (!(await checkRateLimit(`create-member:${requestingUser.id}`, 60, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()

    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('user_id', requestingUser.id)
      .single()

    if (!requesterProfile || requesterProfile.role !== 'gym_owner') {
      return NextResponse.json({ error: 'Only gym owners can create members' }, { status: 403 })
    }

    if (requesterProfile.gym_id !== gymId) {
      return NextResponse.json({ error: 'Cannot create members for a different gym' }, { status: 403 })
    }

    const { data: gymData } = await supabase.from('gyms').select('name, type, member_cap').eq('id', gymId).single()
    const gymAudience = (gymData as any)?.type || 'gym'

    // Enforce the plan's member cap (if the org is on a paid tier).
    const cap = (gymData as any)?.member_cap
    if (cap != null) {
      const { count } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('gym_id', gymId)
        .eq('role', 'member')
      const word = gymAudience === 'academy' ? 'students' : gymAudience === 'trainer' ? 'clients' : 'members'
      if ((count || 0) >= cap) {
        return NextResponse.json(
          { error: `You've reached your plan limit of ${cap} ${word}. Upgrade your plan to add more.` },
          { status: 403 },
        )
      }
    }

    const tempPassword = generateTempPassword()

    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name },
    })

    if (createError) {
      return NextResponse.json({ error: createError.message }, { status: 400 })
    }

    if (!newUser.user) {
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 })
    }

    // Upsert (not insert): a Supabase trigger may auto-create a profile row when the
    // auth user is created, so we update that row instead of colliding on user_id.
    const { data: newProfile, error: profileError } = await supabase
      .from('profiles')
      .upsert({
        user_id: newUser.user.id,
        gym_id: gymId,
        role: 'member',
        name,
        email,
        audience: gymAudience,
        onboarding_complete: false,
      }, { onConflict: 'user_id' })
      .select('id, gym_id')
      .single()

    if (profileError || !newProfile) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      return NextResponse.json({ error: 'Failed to create profile: ' + (profileError?.message || 'unknown error') }, { status: 500 })
    }

    // Actor is the gym owner who provisioned this account, not the member
    // themselves. Non-fatal: the account already exists at this point.
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'member.created',
      memberId: newProfile.id,
      gymId: newProfile.gym_id,
      payload: { creation_method: 'staff_created' },
      actorType: 'owner',
      actorId: requesterProfile.id,
      source: 'create-member',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: newProfile.id,
        gym_id: newProfile.gym_id,
        event_type: 'member.created',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
    }

    try {
      await sendWelcomeEmail(email, name, tempPassword, gymData?.name || 'Your Gym')
    } catch (emailErr) {
      await logError('create-member:welcome-email', emailErr, { severity: 'warning', context: { email } })
    }

    return NextResponse.json({ success: true, userId: newUser.user.id, tempPassword })
  } catch (err) {
    await logError('create-member', err, { severity: 'error' })
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
