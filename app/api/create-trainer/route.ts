import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/resend'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { generateTempPassword } from '@/lib/auth/tempPassword'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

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

    // Session 2 production-readiness audit (P1): every sibling account-
    // creation route (create-gym, create-member, delete-member, signup-org)
    // already has this guard; this route was the one gap. Same bound as
    // create-member (60/owner/hour) — trainer accounts are provisioned less
    // often than member accounts, but there's no reason to allow more.
    if (!(await checkRateLimit(`create-trainer:${requestingUser.id}`, 60, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()

    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('role, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()

    if (!requesterProfile || requesterProfile.role !== 'gym_owner') {
      return NextResponse.json({ error: 'Only gym owners can create trainer accounts' }, { status: 403 })
    }

    if (requesterProfile.gym_id !== gymId) {
      return NextResponse.json({ error: 'Cannot create trainers for a different gym' }, { status: 403 })
    }

    const { data: gymData } = await supabase.from('gyms').select('name').eq('id', gymId).single()

    const tempPassword = generateTempPassword()

    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name, role: 'trainer', audience: 'gym' },
    })

    if (createError) {
      const duplicate = /already.*registered|already.*exists/i.test(createError.message)
      return safeErrorResponse(
        'create-trainer:auth',
        createError,
        duplicate ? 'This email is already registered with Vytal.' : "Couldn't create this trainer's account. Please try again.",
        { status: duplicate ? 409 : 400 },
      )
    }

    if (!newUser.user) {
      return NextResponse.json({ error: 'Failed to create auth user' }, { status: 500 })
    }

    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        user_id: newUser.user.id,
        gym_id: gymId,
        role: 'trainer',
        name,
        email,
        audience: 'gym',
        onboarding_complete: true,
      },
      { onConflict: 'user_id,audience' },
    )

    if (profileError) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      return safeErrorResponse('create-trainer:profile', profileError, "Couldn't create this trainer's profile. Please try again.")
    }

    try {
      await sendWelcomeEmail(email, name, tempPassword, gymData?.name || 'Your Gym')
    } catch (emailErr) {
      console.error('Trainer welcome email failed (non-fatal):', emailErr)
    }

    await captureServerEvent({
      event: POSTHOG_EVENTS.TrainerCreated,
      distinctId: requestingUser.id,
      properties: { gym_id: gymId, trainer_id: newUser.user.id },
    })

    return NextResponse.json({ success: true, userId: newUser.user.id, tempPassword })
  } catch (err) {
    return safeErrorResponse('create-trainer', err, "Couldn't create this trainer. Please try again.")
  }
}
