import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'

// Self-serve signup for individual (consumer) users. Creates an org-less
// member profile with audience 'individual'. The visitor sets their own
// password in the form; we never see or store it in plaintext.
export async function POST(req: NextRequest) {
  try {
    const { name, email, password } = await req.json()

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Name, email and password are required.' }, { status: 400 })
    }
    if (typeof password !== 'string' || password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const supabase = createServiceClient()

    // Reject if this email already has an account.
    const { data: existing } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle()
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists. Try signing in.' }, { status: 409 })
    }

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, role: 'member' },
    })
    if (createErr || !created.user) {
      if (createErr?.message?.toLowerCase().includes('already')) {
        return NextResponse.json({ error: 'An account with this email already exists. Try signing in.' }, { status: 409 })
      }
      return NextResponse.json({ error: createErr?.message || 'Could not create account.' }, { status: 400 })
    }

    const { error: profileErr } = await supabase.from('profiles').upsert({
      user_id: created.user.id,
      gym_id: null,
      role: 'member',
      name,
      email,
      audience: 'individual',
      plan_tier: 'free',
      onboarding_complete: false,
    }, { onConflict: 'user_id' })

    if (profileErr) {
      await supabase.auth.admin.deleteUser(created.user.id)
      return NextResponse.json({ error: 'Could not set up your profile: ' + profileErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('signup-individual', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
