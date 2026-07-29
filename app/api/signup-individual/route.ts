import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
import { recordAcceptance } from '@/lib/services/policyAcceptance'

// A small set of throwaway / disposable email domains. Signups from these are
// rejected outright — they're the most common source of junk "random" accounts.
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.info', '10minutemail.com',
  'tempmail.com', 'temp-mail.org', 'throwawaymail.com', 'trashmail.com', 'yopmail.com',
  'getnada.com', 'dispostable.com', 'maildrop.cc', 'fakeinbox.com', 'sharklasers.com',
  'mailnesia.com', 'mohmal.com', 'emailondeck.com', 'moakt.com', 'tempinbox.com',
])

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

// Self-serve signup for individual (consumer) users. Creates an org-less member
// profile with audience 'individual' and sends an email-confirmation link via
// Supabase Auth. The account cannot sign in until the email is verified
// (provided "Confirm email" is enabled in the Supabase project).
export async function POST(req: NextRequest) {
  try {
    // Throttle account creation: 5 per IP per hour.
    const allowed = await checkRateLimit(`signup:${clientIp(req)}`, 5, 60 * 60 * 1000)
    if (!allowed) {
      return NextResponse.json({ error: 'Too many sign-up attempts. Please try again later.' }, { status: 429 })
    }

    const { name, email, password, next, agreedToPolicies, accessSource } = await req.json()

    // Phase 2 Part 8/9 — this route is shared by TWO genuinely different
    // product surfaces: the paid Individual funnel (/individual/signup,
    // subject to the new pay-first direct-route guard in middleware.ts) and
    // the pre-existing, deliberately-free /try 3-day-preview signup (which
    // must keep working exactly as it always has — Phase 2 does not touch
    // it). Both create a structurally identical profiles row (audience
    // 'individual', plan_tier 'free', subscription_status 'inactive'), so
    // access_source is the ONLY thing that lets middleware.ts tell them
    // apart without guessing. Never trust an arbitrary client string here —
    // whitelist to the two known callers, defaulting to the stricter one.
    const resolvedAccessSource = accessSource === 'free_preview' ? 'free_preview' : 'individual_signup'

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Name, email and password are required.' }, { status: 400 })
    }
    // The signup UI already gates its submit button on this checkbox — this
    // is the server-side enforcement of the same requirement, so acceptance
    // can never be recorded for a request that didn't actually agree.
    if (agreedToPolicies !== true) {
      return NextResponse.json({ error: 'You must accept the Terms and Privacy Policy to continue.' }, { status: 400 })
    }
    if (typeof password !== 'string' || password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const domain = String(email).toLowerCase().split('@')[1] || ''
    if (DISPOSABLE_DOMAINS.has(domain)) {
      return NextResponse.json({ error: 'Please use a permanent, non-disposable email address.' }, { status: 400 })
    }

    // Where the confirmation link should land the user after verifying. Restrict
    // to a same-origin relative path so we can't be used as an open redirect.
    // Every account created through this route is audience: 'individual'
    // below, so the dedicated Individual onboarding is always the correct
    // fallback destination (Phase 2) — not the shared Gym-flavored /onboard.
    const safeNext = typeof next === 'string' && next.startsWith('/') ? next : '/individual/onboarding'

    const service = createServiceClient()

    // Reject if this email already has an account. Phase 6.6 Part 22: this
    // is deliberately NOT "email invalid" — it's an existing-identity signal,
    // with a machine-readable `code` so the client can route to "sign in to
    // add this product" rather than a dead-end error. If that identity
    // doesn't yet have an Individual context, signing in lets them reach
    // /api/individual/add-context (Phase 6.6 Part 4) to add one — no second
    // email, no duplicate auth user.
    const { data: existing } = await service.from('profiles').select('id').eq('email', email).maybeSingle()
    if (existing) {
      return NextResponse.json({
        error: 'An account with this email already exists.',
        code: 'ACCOUNT_EXISTS',
      }, { status: 409 })
    }

    // Use the standard signUp so Supabase sends its confirmation email. When
    // "Confirm email" is enabled, no session is returned until the link is
    // clicked; when it's disabled, a session is returned and we let them proceed.
    const anon = createClient()
    const { data: signUpData, error: signUpErr } = await anon.auth.signUp({
      email,
      password,
      options: {
        // audience is read by the handle_new_user() trigger so the very first
        // profiles row is stamped 'individual' — the upsert below then UPDATES
        // that one row instead of creating a second (which would violate the
        // one-primary-row-per-user partial unique index post-Phase-6.6).
        data: { name, role: 'member', audience: 'individual' },
        emailRedirectTo: `${APP_URL}${safeNext}`,
      },
    })

    if (signUpErr || !signUpData.user) {
      if (signUpErr?.message?.toLowerCase().includes('already') || signUpErr?.message?.toLowerCase().includes('registered')) {
        return NextResponse.json({ error: 'An account with this email already exists.', code: 'ACCOUNT_EXISTS' }, { status: 409 })
      }
      return NextResponse.json({ error: signUpErr?.message || 'Could not create account.' }, { status: 400 })
    }

    // Create/complete the profile row with the correct audience + tier. A DB
    // trigger may have already inserted a bare row, so upsert on user_id.
    const { data: newProfile, error: profileErr } = await service
      .from('profiles')
      .upsert({
        user_id: signUpData.user.id,
        gym_id: null,
        role: 'member',
        name,
        email,
        audience: 'individual',
        plan_tier: 'free',
        onboarding_complete: false,
        access_source: resolvedAccessSource,
      }, { onConflict: 'user_id,audience' })
      .select('id, gym_id')
      .single()

    if (profileErr || !newProfile) {
      await service.auth.admin.deleteUser(signUpData.user.id)
      return NextResponse.json({ error: 'Could not set up your profile: ' + (profileErr?.message || 'unknown error') }, { status: 500 })
    }

    // Non-fatal: the account is already fully created at this point. Event/
    // state/acceptance bookkeeping must never block a signup from completing.
    // accepted_at and policy_version are resolved server-side inside
    // recordAcceptance — never taken from the client.
    await recordAcceptance(service, newProfile.id, 'self_signup')

    const emitResult = await emitMemberEvent(service, {
      eventType: 'member.created',
      memberId: newProfile.id,
      gymId: newProfile.gym_id,
      payload: { creation_method: 'signup_individual' },
      actorType: 'member',
      actorId: newProfile.id,
      source: 'signup-individual',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(service, {
        id: emitResult.event.id,
        member_id: newProfile.id,
        gym_id: newProfile.gym_id,
        event_type: 'member.created',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
    }

    // `verified` is true only when Supabase returned a live session, i.e. email
    // confirmation is turned off. The client uses this to decide whether to show
    // a "check your email" screen or proceed straight in.
    return NextResponse.json({ success: true, verified: Boolean(signUpData.session) })
  } catch (err) {
    await logError('signup-individual', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
