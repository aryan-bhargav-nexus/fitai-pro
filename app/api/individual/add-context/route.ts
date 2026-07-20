import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { recordAcceptance } from '@/lib/services/policyAcceptance'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'

// Vytal — Phase 6.6 Part 4/22. Adds a Vytal Individual product context to
// an ALREADY AUTHENTICATED identity (e.g. an existing Gym member who wants
// to also become an Individual subscriber, using the same email/session).
// This is the counterpart to /api/signup-individual, which only ever
// creates a brand-new auth identity for someone with no account at all.
//
// Server-authoritative throughout: the caller is resolved from their real
// session (never a client-supplied user id), and this route creates a NEW
// `profiles` row for them — `audience: 'individual'`, `is_primary: false`
// (they already have a primary context) — it never touches, reads for
// mutation, or overwrites their existing (Gym/Trainer/Academy) profile row
// in any way. Fully idempotent: calling this twice for someone who already
// has an Individual context is a no-op success, not a duplicate row (the
// `unique(user_id, audience)` constraint from
// supabase/multi-product-identity.sql would reject a duplicate insert
// anyway, but this checks first for an honest, friendly response).
export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 })

    if (!(await checkRateLimit(`individual-add-context:${user.id}`, 10, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, { status: 429 })
    }

    const body = await req.json().catch(() => ({}))
    const agreedToPolicies = body?.agreedToPolicies === true
    if (!agreedToPolicies) {
      return NextResponse.json({ error: 'You must accept the Terms and Privacy Policy to continue.' }, { status: 400 })
    }

    const supabase = createServiceClient()

    // Look up ALL of this identity's existing rows — we need their
    // name/email (to seed the new row) and to confirm they don't already
    // have an Individual context.
    const { data: existingRows } = await supabase
      .from('profiles')
      .select('id, name, email, audience')
      .eq('user_id', user.id)

    if (!existingRows || existingRows.length === 0) {
      // No profile at all yet — this route is specifically for adding a
      // SECOND context to an existing identity; a brand-new identity should
      // go through /api/signup-individual instead.
      return NextResponse.json({ error: 'No existing account found for this session.' }, { status: 404 })
    }

    const already = existingRows.find(r => r.audience === 'individual')
    if (already) {
      return NextResponse.json({ success: true, alreadyExisted: true, profileId: already.id })
    }

    const reference = existingRows[0]

    const { data: newProfile, error: insertError } = await supabase
      .from('profiles')
      .insert({
        user_id: user.id,
        gym_id: null,
        role: 'member',
        name: reference.name,
        email: reference.email,
        audience: 'individual',
        plan_tier: 'free',
        onboarding_complete: false,
        is_primary: false,
      })
      .select('id, gym_id')
      .single()

    if (insertError || !newProfile) {
      await logError('individual-add-context:insert', insertError?.message || 'insert returned no row', { severity: 'error', context: { userId: user.id } })
      return NextResponse.json({ error: 'Could not add Vytal Individual to your account. Please try again.' }, { status: 500 })
    }

    await recordAcceptance(supabase, newProfile.id, 'self_signup')

    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'member.created',
      memberId: newProfile.id,
      gymId: null,
      payload: { creation_method: 'individual_add_context' },
      actorType: 'member',
      actorId: newProfile.id,
      source: 'individual-add-context',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: newProfile.id,
        gym_id: null,
        event_type: 'member.created',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
    }

    return NextResponse.json({ success: true, alreadyExisted: false, profileId: newProfile.id })
  } catch (err) {
    await logError('individual-add-context', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
