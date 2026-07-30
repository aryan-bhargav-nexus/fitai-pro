import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'
import { recordAcceptance } from '@/lib/services/policyAcceptance'

// Self-serve signup for organisation owners (gym / academy / trainer).
// Creates the owner account + the organisation. Payment happens next via
// create-subscription; the webhook then activates the org.
const VALID = ['gym', 'academy', 'trainer']

export async function POST(req: NextRequest) {
  try {
    // Throttle account creation: 5 per IP per hour.
    const allowed = await checkRateLimit(`signup-org:${clientIp(req)}`, 5, 60 * 60 * 1000)
    if (!allowed) {
      return NextResponse.json({ error: 'Too many sign-up attempts. Please try again later.' }, { status: 429 })
    }

    const { name, email, password, orgName, audience, agreedToPolicies } = await req.json()

    if (!name || !email || !password || !orgName || !audience) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 })
    }
    if (agreedToPolicies !== true) {
      return NextResponse.json({ error: 'You must accept the Terms and Privacy Policy to continue.' }, { status: 400 })
    }
    if (!VALID.includes(audience)) {
      return NextResponse.json({ error: 'Invalid organisation type.' }, { status: 400 })
    }
    if (typeof password !== 'string' || password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const supabase = createServiceClient()

    const { data: existing } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle()
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists. Try signing in.' }, { status: 409 })
    }

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, role: 'gym_owner', audience },
    })
    if (createErr || !created.user) {
      if (createErr?.message?.toLowerCase().includes('already')) {
        return NextResponse.json({ error: 'An account with this email already exists. Try signing in.' }, { status: 409 })
      }
      return safeErrorResponse('signup-org:auth', createErr || new Error('createUser returned no user'), 'Could not create your account. Please try again.', { status: 400 })
    }

    const { data: gym, error: gymErr } = await supabase
      .from('gyms')
      .insert({ name: orgName, owner_id: created.user.id, owner_email: email, type: audience, status: 'active', subscription_status: 'inactive' })
      .select('id')
      .single()
    if (gymErr || !gym) {
      await supabase.auth.admin.deleteUser(created.user.id)
      return safeErrorResponse('signup-org:org', gymErr || new Error('insert returned no row'), 'Could not create your organisation. Please try again.')
    }

    const { data: newProfile, error: profErr } = await supabase
      .from('profiles')
      .upsert({
        user_id: created.user.id,
        gym_id: gym.id,
        role: 'gym_owner',
        name,
        email,
        audience,
        onboarding_complete: true,
      }, { onConflict: 'user_id,audience' })
      .select('id')
      .single()
    if (profErr || !newProfile) {
      await supabase.auth.admin.deleteUser(created.user.id)
      await supabase.from('gyms').delete().eq('id', gym.id)
      return safeErrorResponse('signup-org:profile', profErr || new Error('upsert returned no row'), 'Could not set up your profile. Please try again.')
    }

    await recordAcceptance(supabase, newProfile.id, 'organisation_signup')

    return NextResponse.json({ success: true, gymId: gym.id })
  } catch (err) {
    return safeErrorResponse('signup-org', err, 'Could not complete sign-up. Please try again.')
  }
}
