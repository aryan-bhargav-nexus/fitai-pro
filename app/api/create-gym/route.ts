import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { sendWelcomeEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export async function POST(req: NextRequest) {
  try {
    const { gymName, ownerName, ownerEmail, type } = await req.json()

    if (!gymName || !ownerName || !ownerEmail) {
      return NextResponse.json({ error: 'gymName, ownerName, ownerEmail required' }, { status: 400 })
    }
    const orgType = ['gym', 'academy', 'trainer'].includes(type) ? type : 'gym'

    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = createServiceClient()

    const { data: reqProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', requestingUser.id)
      .single()

    if (!reqProfile || reqProfile.role !== 'super_admin') {
      return NextResponse.json({ error: 'Super admin only' }, { status: 403 })
    }

    const tempPassword = generateTempPassword()

    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email: ownerEmail,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name: ownerName },
    })

    if (createError) return NextResponse.json({ error: createError.message }, { status: 400 })
    if (!newUser.user) return NextResponse.json({ error: 'Failed to create user' }, { status: 500 })

    const { data: gym, error: gymError } = await supabase
      .from('gyms')
      .insert({ name: gymName, owner_id: newUser.user.id, owner_email: ownerEmail, type: orgType, status: 'active' })
      .select()
      .single()

    if (gymError) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      return NextResponse.json({ error: 'Failed to create gym: ' + gymError.message }, { status: 500 })
    }

    const { error: profileError } = await supabase.from('profiles').upsert({
      user_id: newUser.user.id,
      gym_id: gym.id,
      role: 'gym_owner',
      name: ownerName,
      email: ownerEmail,
      audience: orgType,
      onboarding_complete: true,
    }, { onConflict: 'user_id' })

    if (profileError) {
      await supabase.auth.admin.deleteUser(newUser.user.id)
      await supabase.from('gyms').delete().eq('id', gym.id)
      return NextResponse.json({ error: 'Failed to create profile: ' + profileError.message }, { status: 500 })
    }

    try {
      await sendWelcomeEmail(ownerEmail, ownerName, tempPassword, gymName)
    } catch (e) {
      await logError('create-gym:welcome-email', e, { severity: 'warning', context: { ownerEmail } })
    }

    return NextResponse.json({ success: true, gymId: gym.id })
  } catch (err) {
    await logError('create-gym', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
