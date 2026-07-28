import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/error-logger'
import {
  type WorkoutMutationProposal, type NutritionMutationProposal, type MealReplacementProposal, type RecurringConstraintProposal,
} from '@/lib/individual/vyraMutations'
import { EXERCISE_PRESCRIPTION_SCHEMA, MEAL_ITEM_SCHEMA, MEAL_SCHEMA } from '@/lib/individual/planSchema'
import { resolveVyraAccess, vyraAccessDeniedResponse } from '@/lib/individual/vyraAccess'
import { executeVyraAction } from '@/lib/vyra/actions/executor'
import type { VyraActionRequest, VyraActionType } from '@/lib/vyra/actions/types'

// Controlled mutation application (Phase 4 Part 7, Finalization Parts 1-2,
// Phase 3D controlled-action system). This is the ONLY place a VYRA-proposed
// change is ever written to a plan. The client sends back the exact proposal
// it showed the person for confirmation, but nothing here is trusted at face
// value: plan ownership is re-verified from the server-resolved session
// (never a client-supplied member id or plan id, Phase 4 Part 24), the
// CURRENT plan is re-loaded fresh from the database, and the fully-mutated
// plan is re-validated against the complete individual_v1 schema before
// anything is written (Phase 4 Part 25). Phase 3D: dispatch now goes through
// the explicit action registry/executor (lib/vyra/actions/executor.ts)
// rather than calling applyXMutation directly here — the registry enforces
// product+capability, and the executor adds idempotency + audit-event
// wiring, but the underlying mutation logic itself is unchanged.

const ACTION_ID = z.string().uuid()

const WORKOUT_BODY = z.object({
  type: z.literal('workout'),
  planId: z.string().uuid(),
  actionId: ACTION_ID,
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
  actionId: ACTION_ID,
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
  actionId: ACTION_ID,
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
  actionId: ACTION_ID,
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

// Client-facing `type` -> internal registry action type (Part 3 — the
// literal Gemini/client can influence is never itself a table/route/RPC
// name; it's mapped here to a fixed, registry-known action type).
const ACTION_TYPE_BY_BODY_TYPE: Record<string, VyraActionType> = {
  workout: 'workout.replace_exercise',
  nutrition: 'nutrition.replace_meal_item',
  meal: 'nutrition.replace_meal',
  recurring_constraint: 'nutrition.add_recurring_constraint',
}

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`vyra-apply:${user.id}`, 15, 60 * 1000))) {
      return NextResponse.json({ error: 'Too many changes. Please slow down.' }, { status: 429 })
    }

    const supabase = createServiceClient()
    const access = await resolveVyraAccess(supabase, user.id)
    if (!access.allowed) {
      const { body, status } = vyraAccessDeniedResponse(access)
      return NextResponse.json(body, { status })
    }
    const profile = access.profile!

    const allergens = [
      ...(Array.isArray(profile.allergens) ? profile.allergens : []),
      ...(profile.other_allergens ? [profile.other_allergens] : []),
    ]

    const rawBody = await req.json().catch(() => null)
    const bodyType = rawBody?.type
    const actionType = typeof bodyType === 'string' ? ACTION_TYPE_BY_BODY_TYPE[bodyType] : undefined
    if (!actionType) return NextResponse.json({ error: 'Unknown mutation type.' }, { status: 400 })

    let request: VyraActionRequest

    if (bodyType === 'workout') {
      const parsed = WORKOUT_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      request = {
        actionType: 'workout.replace_exercise', actionId: parsed.data.actionId, product: 'individual',
        memberId: profile.id, planId: parsed.data.planId, proposal: parsed.data.proposal as WorkoutMutationProposal,
      }
    } else if (bodyType === 'nutrition') {
      const parsed = NUTRITION_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      request = {
        actionType: 'nutrition.replace_meal_item', actionId: parsed.data.actionId, product: 'individual',
        memberId: profile.id, planId: parsed.data.planId, proposal: parsed.data.proposal as NutritionMutationProposal, allergens,
      }
    } else if (bodyType === 'meal') {
      const parsed = MEAL_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      request = {
        actionType: 'nutrition.replace_meal', actionId: parsed.data.actionId, product: 'individual',
        memberId: profile.id, planId: parsed.data.planId, proposal: parsed.data.proposal as MealReplacementProposal, allergens,
      }
    } else {
      const parsed = RECURRING_CONSTRAINT_BODY.safeParse(rawBody)
      if (!parsed.success) return NextResponse.json({ error: 'Invalid mutation request.' }, { status: 400 })
      request = {
        actionType: 'nutrition.add_recurring_constraint', actionId: parsed.data.actionId, product: 'individual',
        memberId: profile.id, planId: parsed.data.planId, proposal: parsed.data.proposal as RecurringConstraintProposal,
        allergens, memory: parsed.data.memory,
      }
    }

    const result = await executeVyraAction(supabase, request, profile.gym_id ?? null)
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 422 })
    return NextResponse.json({
      success: true, alreadyApplied: result.alreadyApplied, memorySaved: result.memorySaved, warning: result.warning,
    })
  } catch (err) {
    await logError('vyra-apply-mutation', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
