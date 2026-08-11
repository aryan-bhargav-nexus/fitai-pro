import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { generateTempPassword } from '@/lib/auth/tempPassword'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

export async function POST(req: NextRequest) {
  try {
    const { gymName, ownerName, ownerEmail, password, type } = await req.json()

    if (!gymName || !ownerName || !ownerEmail) {
      return NextResponse.json({ error: 'gymName, ownerName, ownerEmail required' }, { status: 400 })
    }
    const orgType = ['gym', 'academy', 'trainer'].includes(type) ? type : 'gym'

    // Authenticate the requester. Prefer an explicit Bearer token sent by the
    // browser client (always freshly refreshed) — this avoids intermittent
    // "Unauthorized" errors when the cookie-based session token has expired and
    // hasn't been refreshed in the route handler. Falls back to the cookie.
    const authHeader = req.headers.get('authorization') || ''
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : null
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = bearer
      ? await userSupabase.auth.getUser(bearer)
      : await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Throttle org creation: 20/user/hour.
    if (!(await checkRateLimit(`create-gym:${requestingUser.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()

    const { data: reqProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()

    if (!reqProfile || reqProfile.role !== 'super_admin') {
      return NextResponse.json({ error: 'Super admin only' }, { status: 403 })
    }

    // Use the password the admin typed (if any), otherwise generate one.
    const customPassword = typeof password === 'string' ? password.trim() : ''
    if (customPassword && customPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 })
    }
    const tempPassword = customPassword || generateTempPassword()

    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email: ownerEmail,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name: ownerName, role: 'gym_owner', audience: orgType },
    })

    if (createError) {
      const duplicate = /already.*registered|already.*exists/i.test(createError.message)
      return safeErrorResponse(
        'create-gym:auth',
        createError,
        duplicate ? 'This email is already registered with Vytal.' : 'Could not create this owner account. Please try again.',
        { status: duplicate ? 409 : 400 },
      )
    }
    if (!newUser.user) return NextResponse.json({ error: 'Failed to create user' }, { status: 500 })

    const { data: gym, error: gymError } = await supabase
      .from('gyms')
      .insert({ name: gymName, owner_id: newUser.user.id, owner_email: ownerEmail, type: orgType, status: 'active' })
      .select()
      .single()

    if (gymError) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      return safeErrorResponse('create-gym:org', gymError, 'Could not create this organisation. Please try again.')
    }

    const { error: profileError } = await supabase.from('profiles').upsert({
      user_id: newUser.user.id,
      gym_id: gym.id,
      role: 'gym_owner',
      name: ownerName,
      email: ownerEmail,
      audience: orgType,
      onboarding_complete: true,
    }, { onConflict: 'user_id,audience' })

    if (profileError) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      await supabase.from('gyms').delete().eq('id', gym.id)
      return safeErrorResponse('create-gym:profile', profileError, 'Could not set up the owner profile. Please try again.')
    }

    // Only email a welcome/credentials message when we generated the password.
    // If the admin set the password themselves, they'll share it directly.
    if (!customPassword) {
      try {
        await sendWelcomeEmail(ownerEmail, ownerName, tempPassword, gymName)
      } catch (e) {
        await logError('create-gym:welcome-email', e, { severity: 'warning', context: { ownerEmail } })
      }
    }

    await captureServerEvent({
      event: POSTHOG_EVENTS.GymCreated,
      distinctId: requestingUser.id,
      properties: { gym_id: gym.id, category: orgType },
    })

    return NextResponse.json({ success: true, gymId: gym.id, password: tempPassword })
  } catch (err) {
    return safeErrorResponse('create-gym', err, 'Could not create this organisation. Please try again.')
  }
}
