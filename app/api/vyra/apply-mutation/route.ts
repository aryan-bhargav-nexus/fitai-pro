import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/error-logger'
import {
  applyWorkoutMutation, applyNutritionMutation, applyMealReplacementMutation, applyRecurringConstraintAndRemember,
  type WorkoutMutationProposal, type NutritionMutationProposal, type MealReplacementProposal, type RecurringConstraintProposal,
} from '@/lib/individual/vyraMutations'
import { EXERCISE_PRESCRIPTION_SCHEMA, MEAL_ITEM_SCHEMA, MEAL_SCHEMA } from '@/lib/individual/planSchema'

// Controlled mutation application (Phase 4 Part 7, Finalization Parts 1-2).
// This is the ONLY place a VYRA-proposed change is ever written to a plan.
// The client sends back the exact proposal it showed the person for
// confirmation, but nothing here is trusted at face value: plan ownership
// is re-verified from the server-resolved session (never a client-supplied
// member id or plan id, Phase 4 Part 24), the CURRENT plan is re-loaded
// fresh from the database, and the fully-mutated plan is re-validated
// against the complete individual_v1 schema before anything is written
// (Phase 4 Part 25 — a schema failure rejects the mutation outright, never
// a partial write).

const WORKOUT_BODY = z.object({
  type: z.literal('workout'),
  planId: z.string().uuid(),
  proposal: z.object({
    type: z.literal('replace_exercise'),
    day: z.string(),
    split: z.enum(['split_a', 'split_b']),
    previous: EXERCISE_PRESCRIPTION_SCHEMA,
    replacement: EXERCISE_PRESCRIPTION_SCHEMA,
    reason: z.string(),
  }),
})

const NUTRITION_BODY = z.object({
  type: z.literal('nutrition'),
  planId: z.string().uuid(),
  proposal: z.object({
    type: z.literal('replace_meal_item'),
    day: z.string(),
    meal: z.string(),
    previous: MEAL_ITEM_SCHEMA,
    replacement: MEAL_ITEM_SCHEMA,
    reason: z.string(),
  }),
})

const MEAL_BODY = z.object({
  type: z.literal('meal'),
  planId: z.string().uuid(),
  proposal: z.object({
    type: z.literal('replace_meal'),
    day: z.string(),
    previousMeal: MEAL_SCHEMA,
    newMeal: MEAL_SCHEMA,
    reason: z.string(),
  }),
})

const RECURRING_CONSTRAINT_BODY = z.object({
  type: z.literal('recurring_constraint'),
  planId: z.string().uuid(),
  proposal: z.object({
    type: z.literal('add_recurring_dietary_constraint'),
    day: z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
    constraint: z.string().min(1).max(200),
    changes: z.array(z.object({
      meal: z.string(),
      previous: MEAL_ITEM_SCHEMA,
      replacement: MEAL_ITEM_SCHEMA,
    })).min(1).max(15),
    reason: z.string(),
  }),
  memory: z.object({
    memoryType: z.string().min(1).max(60),
    memoryKey: z.string().min(1).max(120),
    memoryValue: z.string().min(1).max(500),
  }),
})

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`vyra-apply:${user.id}`, 15, 60 * 1000))) {
      return NextResponse.json({ error: 'Too many changes. Please slow down.' }, { status: 429 })
    }

    const supabase = createServiceClient()
    const { data: profile } = await supabase.from('profiles').select('id, audience, allergens, other_allergens').eq('user_id', user.id).eq('audience', 'individual').single()
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    if (profile.audience !== 'individual') return NextResponse.json({ error: 'Not available' }, { status: 403 })

    const allergens = [
      ...(Array.isArray(profile.allergens) ? profile.allergens : []),
      ...(profile.other_allergens ? [profile.other_allergens] : []),
    ]

    const rawBody = await req.json().catch(() => null)
    const bodyType = rawBody?.type

    if (bodyType === 'workout') {
      const parsed = WORKOUT_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      const result = await applyWorkoutMutation(supabase, profile.id, parsed.data.planId, parsed.data.proposal as WorkoutMutationProposal)
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 })
      return NextResponse.json({ success: true })
    }

    if (bodyType === 'nutrition') {
      const parsed = NUTRITION_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      const result = await applyNutritionMutation(supabase, profile.id, parsed.data.planId, parsed.data.proposal as NutritionMutationProposal, allergens)
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 })
      return NextResponse.json({ success: true })
    }

    if (bodyType === 'meal') {
      const parsed = MEAL_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      const result = await applyMealReplacementMutation(supabase, profile.id, parsed.data.planId, parsed.data.proposal as MealReplacementProposal, allergens)
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 })
      return NextResponse.json({ success: true })
    }

    if (bodyType === 'recurring_constraint') {
      const parsed = RECURRING_CONSTRAINT_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      // One controlled server-side operation (Finalization Part 1): applies
      // every affected meal atomically, then — only on success — stores the
      // durable memory. Never the reverse order.
      const result = await applyRecurringConstraintAndRemember(
        supabase, profile.id, parsed.data.planId, parsed.data.proposal as RecurringConstraintProposal, allergens, parsed.data.memory,
      )
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 })
      return NextResponse.json({ success: true, memorySaved: result.memorySaved, warning: result.warning })
    }

    return NextResponse.json({ error: 'Unknown mutation type.' }, { status: 400 })
  } catch (err) {
    await logError('vyra-apply-mutation', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
