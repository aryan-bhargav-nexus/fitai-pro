import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
import { evaluateMemberMemories } from '@/lib/services/memberMemory'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

// Server-side replacement for the direct browser -> Postgres write that used
// to happen in app/onboard/page.tsx. Always operates on the caller's OWN
// profile (resolved from the authenticated session) — no client-supplied
// member id, so there is nothing here for a caller to spoof.

const CompleteProfileSchema = z.object({
  primary_goal: z.enum(['fat_loss', 'muscle_gain', 'strength', 'fitness']),
  training_experience: z.enum(['beginner', 'intermediate', 'advanced']),
  dietary_preference: z.enum(['vegetarian', 'vegan', 'eggetarian', 'non_vegetarian']),
  days_available: z.number().int().min(1).max(7),
  age: z.number().int().min(18).max(120).nullable(),
  gender: z.enum(['male', 'female', 'other']).nullable().optional(),
  injury_history: z.string().max(2000).nullable().optional(),
  medical_considerations: z.string().max(2000).nullable().optional(),
  sport: z.string().max(200).nullable().optional(),
  target_goal: z.string().max(200).nullable().optional(),
  goal_timeframe: z.string().max(200).nullable().optional(),
  available_equipment: z.array(z.string().max(100)).max(50).nullable().optional(),
  allergens: z.array(z.string().max(100)).max(50).nullable().optional(),
  other_allergens: z.string().max(500).nullable().optional(),
  position: z.string().max(200).nullable().optional(),
  team_name: z.string().max(200).nullable().optional(),
  competition_date: z.string().max(200).nullable().optional(),
  diet_budget: z.number().int().min(0).max(1000000).nullable().optional(),
  supplements_ok: z.boolean().nullable().optional(),
  // Vytal Individual's self-reported baseline (Phase 2) — optional, and
  // unused by the Gym onboarding flow, which simply never sends them.
  height_cm: z.number().min(50).max(280).nullable().optional(),
  weight_kg: z.number().min(20).max(400).nullable().optional(),
  body_type: z.enum(['leaner', 'athletic', 'fuller', 'prefer_not_to_say']).nullable().optional(),
  // Phase 3, Training Intelligence Rule 10 — session length Vytal must fit
  // generated workouts within. Optional/unused by the Gym flow.
  session_duration_minutes: z.number().int().min(15).max(180).nullable().optional(),
  // Phase 6.6: which of the caller's product-context rows this update
  // targets. Every pre-6.6 caller omits it, resolving to is_primary=true —
  // zero behavior change for existing traffic. Individual's own onboarding/
  // profile-edit flows pass 'individual' explicitly.
  audience: z.enum(['individual']).optional(),
})

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Backstop throttle: 30/user/hour — generous enough for onboarding + a
    // handful of rescans, tight enough to not be a spam vector.
    if (!(await checkRateLimit(`complete-profile:${requestingUser.id}`, 30, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const rawBody = await req.json().catch(() => null)
    const parsed = CompleteProfileSchema.safeParse(rawBody)
    if (!parsed.success) {
      const message = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')
      return NextResponse.json({ error: 'Invalid profile data — ' + message }, { status: 400 })
    }
    const input = parsed.data

    const supabase = createServiceClient()

    // Phase 6.6: scoped to the SPECIFIC product-context row this update is
    // for — never an ambiguous "whichever row matches user_id" match, which
    // would throw for a dual-context caller and, on the UPDATE below, would
    // silently write to every row this identity owns if left unscoped.
    const contextFilter = input.audience ? { audience: input.audience } : { is_primary: true }
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, gym_id')
      .eq('user_id', requestingUser.id)
      .match(contextFilter)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    const { data: updated, error: updateError } = await supabase
      .from('profiles')
      .update({
        primary_goal: input.primary_goal,
        training_experience: input.training_experience,
        dietary_preference: input.dietary_preference,
        days_available: input.days_available,
        age: input.age,
        gender: input.gender ?? null,
        injury_history: input.injury_history || null,
        medical_considerations: input.medical_considerations || null,
        sport: input.sport || null,
        target_goal: input.target_goal || null,
        goal_timeframe: input.goal_timeframe || null,
        available_equipment: input.available_equipment?.length ? input.available_equipment : null,
        allergens: input.allergens?.length ? input.allergens : null,
        other_allergens: input.other_allergens || null,
        position: input.position || null,
        team_name: input.team_name || null,
        competition_date: input.competition_date || null,
        diet_budget: input.diet_budget ?? null,
        supplements_ok: input.supplements_ok ?? null,
        height_cm: input.height_cm ?? null,
        weight_kg: input.weight_kg ?? null,
        body_type: input.body_type ?? null,
        session_duration_minutes: input.session_duration_minutes ?? null,
      })
      // Phase 6.6: scoped to the exact profile row resolved above (by id,
      // not user_id) — a dual-context person completing/editing ONE
      // product's profile must never silently update the OTHER context's
      // row too.
      .eq('id', profile.id)
      .select('id, gym_id, updated_at')
      .single()

    if (updateError || !updated) {
      return safeErrorResponse(
        'complete-profile',
        updateError || new Error('update returned no row'),
        "Couldn't save your details. Please try again.",
        { memberId: profile.id },
      )
    }

    // Event emission + state update are non-fatal to this request: the
    // profile write already succeeded, and the member must not be blocked
    // from continuing onboarding (upload/extract/generate come next) because
    // event bookkeeping failed. Failures are already logged inside these
    // calls via error_logs.
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'profile.completed',
      memberId: updated.id,
      gymId: updated.gym_id,
      payload: { profile_updated_at: updated.updated_at },
      actorType: 'member',
      actorId: updated.id,
      source: 'onboarding',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: updated.id,
        gym_id: updated.gym_id,
        event_type: 'profile.completed',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
      // Non-fatal, deterministic memory evaluation — a fresh/changed
      // profile can create or supersede goal_profile_fact memories.
      await evaluateMemberMemories(supabase, updated.id)
        .catch(err => logError('memory:profile-trigger', err, { severity: 'warning', memberId: updated.id }))
    }

    await captureServerEvent({
      event: POSTHOG_EVENTS.ProfileUpdated,
      distinctId: requestingUser.id,
      properties: { gym_id: updated.gym_id },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return safeErrorResponse('complete-profile', err, "Couldn't save your details. Please try again.")
  }
}
