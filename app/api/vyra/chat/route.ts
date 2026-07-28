import { NextRequest } from 'next/server'
import { randomUUID } from 'crypto'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/error-logger'
import { assembleVyraContext, serializeVyraContext } from '@/lib/individual/vyraContext'
import { interpretVyraMessage } from '@/lib/individual/vyraIntent'
import { vyraAccessDeniedResponse } from '@/lib/individual/vyraAccess'
import { resolveVyraProductAccess } from '@/lib/vyra/productAccess'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'
import { resolveResponseMode } from '@/lib/vyra/intentRouting'
import { selectRelevantDomains } from '@/lib/vyra/contextRelevance'
import { buildVyraSystemPrompt } from '@/lib/vyra/prompt'
import { ndjsonStreamFromEvents, type VyraStreamEvent } from '@/lib/vyra/stream'
import { streamModelText } from '@/lib/gemini'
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
//
// Phase 3B: this route now returns a streamed NDJSON body
// (lib/vyra/stream.ts) instead of a single JSON object. Classification
// (interpretVyraMessage) is unchanged — same context, same target
// extraction. lib/vyra/intentRouting.ts::resolveResponseMode decides, from
// the ALREADY-COMPLETE classification result, whether to stream a
// conversational answer (informational/plan_explanation/
// temporary_adjustment/schedule_change) or send the existing structured
// proposal as a single atomic frame (workout_modification/
// nutrition_modification/durable_preference/unsupported/safety_escalation)
// — the proposal pipeline itself (vyraMutations.ts) is untouched, and a
// proposal is never assembled from streamed deltas.
async function* structuredResponseEvents(
  responseText: string,
  proposal: Omit<Extract<VyraStreamEvent, { type: 'proposal' }>, 'type'>,
): AsyncGenerator<VyraStreamEvent> {
  yield { type: 'text_delta', text: responseText }
  yield { type: 'proposal', ...proposal }
}

async function* streamedResponseEvents(
  systemPrompt: string,
  history: { role: string; content: string }[],
  message: string,
  signal?: AbortSignal,
): AsyncGenerator<VyraStreamEvent> {
  for await (const chunk of streamModelText(systemPrompt, history, message, signal)) {
    yield { type: 'text_delta', text: chunk }
  }
}

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`vyra-chat:${user.id}`, 20, 60 * 1000))) {
      return Response.json({ error: 'Too many messages. Please slow down.' }, { status: 429 })
    }

    const { message, activeContext: rawActiveContext } = await req.json()
    if (!message || typeof message !== 'string' || !message.trim()) {
      return Response.json({ error: 'A message is required.' }, { status: 400 })
    }
    if (message.length > 2000) {
      return Response.json({ error: 'Message is too long.' }, { status: 400 })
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
      return Response.json(body, { status })
    }
    const profile = access.profile!

    // Perf — context assembly and chat-history are independent reads
    // (neither's result feeds the other), so they run concurrently instead
    // of one after another. access.profile above already resolved the exact
    // row assembleVyraContext would otherwise re-query (same table, same
    // audience filter) — passed through instead of doubling that round trip
    // on every single message.
    const [context, { data: historyRows }] = await Promise.all([
      assembleVyraContext(supabase, user.id, activeContext, profile),
      supabase
        .from('chat_messages')
        .select('role, content')
        .eq('member_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ])
    if (!context) return Response.json({ error: 'Could not load your context' }, { status: 404 })
    const history = (historyRows || []).reverse()

    // Perf — persisting the user's own message doesn't gate classification
    // (interpretVyraMessage reads the in-memory `message` string, never this
    // row back from the DB), so this insert runs alongside it instead of
    // blocking it.
    const [interpretation] = await Promise.all([
      interpretVyraMessage(message, context, history),
      supabase.from('chat_messages').insert({ member_id: profile.id, role: 'user', content: message }),
    ])
    const mode = resolveResponseMode(interpretation.intent)

    const persistAssistantMessage = async (fullText: string) => {
      await supabase.from('chat_messages').insert({ member_id: profile.id, role: 'assistant', content: fullText })
    }

    let stream: ReadableStream<Uint8Array>

    if (mode === 'structured') {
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

      // Bug found while wiring the typed stream protocol: `memoryProposal`
      // here is `interpretation.proposed_durable_memory`, shaped by
      // INTERPRETATION_SCHEMA as snake_case ({memory_type, memory_key,
      // memory_value}) — but VyraOverlay.tsx has always read camelCase
      // (`m.memoryProposal.memoryValue`) and `/api/vyra/memory`'s POST body
      // schema requires camelCase too. Every "Remember this?" confirmation
      // was therefore sending `{memoryType: undefined, ...}` and failing
      // that route's Zod validation — this mapping is the fix, not a
      // pre-existing contract this phase needs to preserve.
      const memoryProposalOut = memoryProposal
        ? { memoryType: memoryProposal.memory_type, memoryKey: memoryProposal.memory_key, memoryValue: memoryProposal.memory_value }
        : null

      // Phase 3D Part 6 — a fresh, server-generated action id whenever a
      // real plan-mutation proposal was built this turn (never for a
      // rejected/null proposal or a memory-only proposal, which aren't plan
      // actions). The model never sees this value; it exists purely so the
      // client can round-trip it unchanged on confirm as the controlled-
      // action idempotency key (lib/vyra/actions/executor.ts).
      const hasMutationProposal = !!(
        workoutProposal
        || (nutritionProposal && !('rejected' in nutritionProposal))
        || (mealProposal && !('rejected' in mealProposal))
        || (recurringConstraintProposal && !('rejected' in recurringConstraintProposal))
      )
      const actionId = hasMutationProposal ? randomUUID() : null

      stream = ndjsonStreamFromEvents(
        structuredResponseEvents(interpretation.response_text!, {
          intent: interpretation.intent,
          message: interpretation.response_text!,
          planId: context.plan.planId,
          actionId,
          workoutProposal,
          nutritionProposal,
          mealProposal,
          recurringConstraintProposal,
          memoryProposal: memoryProposalOut,
        }),
        persistAssistantMessage,
      )
    } else {
      // Phase 3C Part 3/4 — the streamed-answer call (unlike the classify
      // call above, which needs everything for target extraction — Part 19)
      // only renders the context domains relevant to this question, using
      // the intent we already know from classification to refine the
      // deterministic keyword/activeContext mapping. No extra LLM call.
      const domains = selectRelevantDomains({
        message, hasActiveContext: !!activeContext, intent: interpretation.intent,
      })
      const systemPrompt = buildVyraSystemPrompt({
        product: 'individual',
        capabilities: getVyraCapabilities('individual'),
        contextText: serializeVyraContext(context, domains),
      })
      stream = ndjsonStreamFromEvents(
        streamedResponseEvents(systemPrompt, history, message, req.signal),
        persistAssistantMessage,
      )
    }

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (err) {
    await logError('vyra-chat', err, { severity: 'error' })
    return Response.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
