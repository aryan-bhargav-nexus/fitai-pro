import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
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

    // Throttle member creation: 60/owner/hour.
    if (!(await checkRateLimit(`create-member:${requestingUser.id}`, 60, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()

    // Phase 6.6: is_primary disambiguates in case the calling owner has since
    // added a second product context of their own (e.g. also subscribed to
    // Vytal Individual) — their Gym-owner identity is always their primary
    // row (Individual, added second, is never primary), so this keeps
    // resolving to the correct identity exactly as it always has.
    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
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

    // Phase 6.6 Part 5/7/22 — same-email collision handling. If this email
    // already belongs to a Vytal identity (e.g. an existing Individual
    // subscriber the gym wants to add as a member), LINK a new gym-context
    // profile row to that existing auth identity instead of attempting
    // auth.admin.createUser() again, which Supabase Auth would reject
    // outright (duplicate email) — previously surfaced to the gym owner as
    // an opaque, unexplained failure with no way to proceed.
    const { data: existingRows } = await supabase
      .from('profiles')
      .select('id, user_id, name, email, audience, gym_id')
      .eq('email', email)

    if (existingRows && existingRows.length > 0) {
      const alreadyThisGym = existingRows.find(r => r.gym_id === gymId)
      if (alreadyThisGym) {
        return NextResponse.json({ error: 'This person is already a member of this gym.' }, { status: 409 })
      }

      const existingUserId = existingRows[0].user_id
      const { data: linkedProfile, error: linkError } = await supabase
        .from('profiles')
        .insert({
          user_id: existingUserId,
          gym_id: gymId,
          role: 'member',
          name: existingRows[0].name || name,
          email,
          audience: gymAudience,
          onboarding_complete: false,
          is_primary: false,
        })
        .select('id, gym_id')
        .single()

      if (linkError || !linkedProfile) {
        // Most likely cause: unique(user_id, audience) — this identity
        // already has a row of this SAME audience (e.g. already a member of
        // a DIFFERENT gym; two concurrent 'gym' contexts for one person
        // aren't supported in V1 — see Phase 6.6 report Section 3/37).
        return NextResponse.json({
          error: 'This email already belongs to a Vytal account that can’t be added to this gym automatically. Please contact support.',
        }, { status: 409 })
      }

      const emitResult = await emitMemberEvent(supabase, {
        eventType: 'member.created',
        memberId: linkedProfile.id,
        gymId: linkedProfile.gym_id,
        payload: { creation_method: 'staff_created_linked_existing_identity' },
        actorType: 'owner',
        actorId: requesterProfile.id,
        source: 'create-member',
      })
      if (emitResult.ok && !emitResult.duplicate) {
        await applyEventToMemberState(supabase, {
          id: emitResult.event.id,
          member_id: linkedProfile.id,
          gym_id: linkedProfile.gym_id,
          event_type: 'member.created',
          event_data: emitResult.event.event_data,
          occurred_at: emitResult.event.occurred_at,
        })
      }

      // No temp password / welcome-credentials email — this person already
      // has a working Vytal login. A "you've been added" notification is a
      // real gap (Phase 6.6 report Section 37), not silently faked here.
      await captureServerEvent({
        event: POSTHOG_EVENTS.MemberCreated,
        distinctId: requestingUser.id,
        properties: { gym_id: gymId, member_id: linkedProfile.id, generation_source: 'linked_existing_identity' },
      })
      return NextResponse.json({ success: true, userId: existingUserId, linkedExistingAccount: true })
    }

    const tempPassword = generateTempPassword()

    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name, audience: gymAudience },
    })

    if (createError) {
      // auth.admin.createUser's own message is sometimes user-safe (e.g.
      // "already registered") but not guaranteed to be — never trusted
      // as-is. The one case worth distinguishing for the gym owner is a
      // duplicate email; everything else gets a generic actionable message.
      const duplicate = /already.*registered|already.*exists/i.test(createError.message)
      return safeErrorResponse(
        'create-member:auth',
        createError,
        duplicate ? 'This email is already registered with Vytal.' : "Couldn't create this member's account. Please try again.",
        { status: duplicate ? 409 : 400 },
      )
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
      }, { onConflict: 'user_id,audience' })
      .select('id, gym_id')
      .single()

    if (profileError || !newProfile) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      return safeErrorResponse(
        'create-member:profile',
        profileError || new Error('upsert returned no row'),
        "Couldn't create this member's profile. Please try again.",
      )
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

    await captureServerEvent({
      event: POSTHOG_EVENTS.MemberCreated,
      distinctId: requestingUser.id,
      properties: { gym_id: gymId, member_id: newProfile.id, generation_source: 'staff_created' },
    })

    return NextResponse.json({ success: true, userId: newUser.user.id, tempPassword })
  } catch (err) {
    return safeErrorResponse('create-member', err, "Couldn't create this member. Please try again.")
  }
}
