import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/error-logger'
import { assembleVyraContext } from '@/lib/individual/vyraContext'
import { interpretVyraMessage } from '@/lib/individual/vyraIntent'
import { vyraAccessDeniedResponse } from '@/lib/individual/vyraAccess'
import { resolveVyraProductAccess } from '@/lib/vyra/productAccess'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'
import {
  buildWorkoutReplacementProposal, buildNutritionReplacementProposal,
  buildMealReplacementProposal, buildRecurringConstraintProposal,
} from '@/lib/individual/vyraMutations'

// VYRA's main conversational endpoint (Phase 4). Every step is server-scoped
// to the authenticated session's own profile — never a client-supplied
// member id (Phase 4 Part 24). Classification and proposal-building never
// write to the plan; only /api/vyra/apply-mutation does that, and only
// after explicit confirmation.
//
// Phase 7 Part 2: gated on resolveVyraAccess (audience AND current
// entitlement), never on audience alone — a free-preview, expired-trial, or
// cancelled/expired Individual profile is denied full VYRA access here,
// without touching any of their VYRA memory/conversations/plans/BCA history.
//
// Phase 3A: access resolution now goes through the shared
// lib/vyra/productAccess.ts wrapper (product='individual'), which still
// calls resolveVyraAccess under the hood — audience+entitlement semantics
// are unchanged.
export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`vyra-chat:${user.id}`, 20, 60 * 1000))) {
      return NextResponse.json({ error: 'Too many messages. Please slow down.' }, { status: 429 })
    }

    const { message, activeContext: rawActiveContext } = await req.json()
    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'A message is required.' }, { status: 400 })
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: 'Message is too long.' }, { status: 400 })
    }
    // Shape-only validation — this is never trusted as ownership (Part 3).
    // assembleVyraContext -> assembleTrainingMemory -> getWorkoutSession
    // independently re-resolves and owns-checks sessionId/exerciseId against
    // this request's own authenticated user before using either value.
    const activeContext: WorkoutAssistantActiveContext | undefined =
      rawActiveContext && typeof rawActiveContext === 'object' && rawActiveContext.surface === 'workout' && typeof rawActiveContext.sessionId === 'string'
        ? { surface: 'workout', sessionId: rawActiveContext.sessionId, exerciseId: typeof rawActiveContext.exerciseId === 'string' ? rawActiveContext.exerciseId : undefined }
        : undefined

    const supabase = createServiceClient()

    const access = await resolveVyraProductAccess(supabase, user.id, 'individual')
    if (!access.allowed) {
      const { body, status } = vyraAccessDeniedResponse(access)
      return NextResponse.json(body, { status })
    }
    const profile = access.profile!

    const context = await assembleVyraContext(supabase, user.id, activeContext)
    if (!context) return NextResponse.json({ error: 'Could not load your context' }, { status: 404 })

    const { data: historyRows } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('member_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(10)
    const history = (historyRows || []).reverse()

    await supabase.from('chat_messages').insert({ member_id: profile.id, role: 'user', content: message })

    const interpretation = await interpretVyraMessage(message, context, history)

    let workoutProposal: ReturnType<typeof buildWorkoutReplacementProposal> = null
    let nutritionProposal: Awaited<ReturnType<typeof buildNutritionReplacementProposal>> = null
    let mealProposal: Awaited<ReturnType<typeof buildMealReplacementProposal>> = null
    let recurringConstraintProposal: Awaited<ReturnType<typeof buildRecurringConstraintProposal>> = null

    if (interpretation.intent === 'workout_modification' && interpretation.workout_target) {
      workoutProposal = buildWorkoutReplacementProposal(context, interpretation.workout_target)
    }
    if (interpretation.intent === 'nutrition_modification' && interpretation.nutrition_target) {
      if (interpretation.nutrition_target.target_food) {
        nutritionProposal = await buildNutritionReplacementProposal(context, interpretation.nutrition_target)
      } else {
        // Phase 4 Finalization Part 2 — no specific food named means the
        // person wants the whole meal replaced ("I don't like this
        // breakfast," "replace my Monday dinner").
        mealProposal = await buildMealReplacementProposal(context, interpretation.nutrition_target)
      }
    }
    // Phase 4 Finalization Part 1 — a day-specific dietary constraint
    // updates the ACTIVE plan immediately, bundled into one proposal, rather
    // than only affecting future generations via memory alone.
    let memoryProposal = interpretation.proposed_durable_memory || null
    if (interpretation.intent === 'durable_preference' && interpretation.recurring_constraint_day) {
      recurringConstraintProposal = await buildRecurringConstraintProposal(
        context, interpretation.recurring_constraint_day, memoryProposal?.memory_value || message,
      )
      // The recurring-constraint proposal already carries the memory intent
      // bundled into its own confirmation — showing a second, separate
      // "remember this?" card for the same statement would be redundant and
      // could let the two get confirmed independently of each other.
      if (recurringConstraintProposal) memoryProposal = null
    }

    await supabase.from('chat_messages').insert({ member_id: profile.id, role: 'assistant', content: interpretation.response_text })

    return NextResponse.json({
      intent: interpretation.intent,
      message: interpretation.response_text,
      planId: context.plan.planId,
      workoutProposal,
      nutritionProposal,
      mealProposal,
      recurringConstraintProposal,
      memoryProposal,
    })
  } catch (err) {
    await logError('vyra-chat', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
