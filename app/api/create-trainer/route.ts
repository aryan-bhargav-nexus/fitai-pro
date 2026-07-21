import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/resend'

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
      return NextResponse.json({ error: createError.message }, { status: 400 })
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
      return NextResponse.json(
        { error: 'Failed to create trainer profile: ' + profileError.message },
        { status: 500 },
      )
    }

    try {
      await sendWelcomeEmail(email, name, tempPassword, gymData?.name || 'Your Gym')
    } catch (emailErr) {
      console.error('Trainer welcome email failed (non-fatal):', emailErr)
    }

    return NextResponse.json({ success: true, userId: newUser.user.id, tempPassword })
  } catch (err) {
    console.error('[create-trainer]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 },
    )
  }
}
