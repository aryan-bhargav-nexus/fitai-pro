import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { streamModelText } from '@/lib/gemini'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { detectSafetyEscalation } from '@/lib/vyra/safety'
import { resolveVyraProductAccess } from '@/lib/vyra/productAccess'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'
import { assembleVyraEngineContext, serializeVyraEngineContext } from '@/lib/vyra/context'
import { selectRelevantDomains } from '@/lib/vyra/contextRelevance'
import { buildVyraSystemPrompt } from '@/lib/vyra/prompt'
import { ndjsonStreamFromEvents, type VyraStreamEvent } from '@/lib/vyra/stream'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'

export const maxDuration = 300

// Gym's "AI Trainer" chat endpoint. Phase 3A: runs on the same shared VYRA
// engine Individual's /api/vyra/chat uses (product access resolution,
// context assembly, safety-keyword detection, prompt foundation) instead of
// its own independently-maintained context builder and keyword list.
//
// Phase 3B: streams via the same shared NDJSON protocol/primitives
// Individual's route uses (lib/vyra/stream.ts, lib/gemini.ts::
// streamModelText) instead of the old raw-bytes, unframed
// text/event-stream body. Gym never classifies intent at all — it has no
// mutation capability to route toward (lib/vyra/capabilities.ts denies every
// propose/apply capability for 'gym'), so it always takes the streamed-
// conversation path unconditionally; the Individual mutation pipeline
// (vyraIntent.ts/vyraMutations.ts) is never imported here, let alone
// reachable. The {message, memberId, activeContext} request body and
// {level3Blocked} 422 error shape are unchanged.
async function* gymStreamEvents(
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
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Throttle AI chat: 20 messages/user/minute.
    if (!(await checkRateLimit(`chat:${requestingUser.id}`, 20, 60 * 1000))) {
      return NextResponse.json({ error: 'You are sending messages too quickly. Please slow down.' }, { status: 429 })
    }

    const { message, memberId, activeContext: rawActiveContext } = await req.json()

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'A message is required.' }, { status: 400 })
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: 'Message is too long.' }, { status: 400 })
    }
    if (!memberId) {
      return NextResponse.json({ error: 'message and memberId are required' }, { status: 400 })
    }

    if (requestingUser.id !== memberId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Shape-only validation — never trusted as ownership (Phase 2F Part 3).
    // assembleTrainingMemory -> getWorkoutSession independently re-resolves
    // and owns-checks sessionId/exerciseId against this request's own
    // authenticated user before using either value.
    const activeContext: WorkoutAssistantActiveContext | undefined =
      rawActiveContext && typeof rawActiveContext === 'object' && rawActiveContext.surface === 'workout' && typeof rawActiveContext.sessionId === 'string'
        ? { surface: 'workout', sessionId: rawActiveContext.sessionId, exerciseId: typeof rawActiveContext.exerciseId === 'string' ? rawActiveContext.exerciseId : undefined }
        : undefined

    // Level 3: block messages containing medical/injury/safety keywords.
    // Phase 3A — detection now uses the shared, merged keyword list
    // (lib/vyra/safety.ts, a superset of this route's original list and
    // Individual VYRA's). Gym keeps its existing hard-block response
    // strategy (422, level3Blocked) — only the detection logic is unified.
    if (detectSafetyEscalation(message)) {
      return NextResponse.json({
        error: 'Your message contains health-related keywords (injury, medication, pregnancy, etc.). Please consult a qualified medical professional for these matters. I can only assist with general fitness and nutrition questions.',
        level3Blocked: true,
      }, { status: 422 })
    }

    const supabase = createServiceClient()

    // Phase 2F safety cleanup — this route is exclusively the Gym member's
    // "AI Trainer" widget (components/member/AIChat.tsx is its only caller),
    // so the identity here must always be the caller's Gym member profile —
    // never whichever profile happens to be `is_primary` (a dual-context
    // member's primary identity can legitimately be their Individual
    // profile, which has nothing to do with which product they're using
    // right now). Phase 3A: goes through the shared productAccess wrapper,
    // which for 'gym' still calls resolveWorkoutMemberContext underneath —
    // this route and assembleTrainingMemory (inside the context assembler
    // below) are still guaranteed to resolve to the SAME profile.
    const access = await resolveVyraProductAccess(supabase, requestingUser.id, 'gym')
    if (!access.allowed || !access.profile) {
      return NextResponse.json({ error: 'No Gym member profile found for this account' }, { status: 403 })
    }
    const profileId = access.profile.id

    const [engineContext, historyRes, promptRes] = await Promise.all([
      assembleVyraEngineContext(supabase, requestingUser.id, 'gym', access.profile, activeContext),
      supabase.from('chat_messages').select('role, content').eq('member_id', profileId).order('created_at', { ascending: true }).limit(20),
      supabase.from('ai_prompts').select('system_prompt').eq('name', 'ai_trainer').single(),
    ])

    if (!engineContext) {
      return NextResponse.json({ error: 'Could not load your context' }, { status: 404 })
    }

    // Phase 3C Part 3/4 — Gym never classifies intent (it has no mutation
    // path to route toward), so domain selection here relies purely on the
    // message text + activeContext presence, the same deterministic keyword
    // mapping Individual's streamed path uses. No extra LLM call.
    const domains = selectRelevantDomains({ message, hasActiveContext: !!activeContext })
    const contextText = serializeVyraEngineContext(engineContext, domains)
    // Phase 3A bug fix — previously this route always passed the DB
    // ai_prompts.system_prompt row straight through as chatWithAI's
    // systemPrompt argument, and chatWithAI only appends memberContext when
    // systemPrompt is falsy. Since that row is seeded non-empty, member
    // context (profile/BCA/plan/training memory) was silently NEVER included
    // in the actual prompt sent to the model. buildVyraSystemPrompt always
    // appends the context section itself, so it can no longer be dropped.
    const systemPrompt = buildVyraSystemPrompt({
      product: 'gym',
      capabilities: getVyraCapabilities('gym'),
      adminOverride: promptRes.data?.system_prompt,
      contextText,
    })

    const history = (historyRes.data || []).map((m: { role: string; content: string }) => ({
      role: m.role as string,
      content: m.content as string,
    }))

    await supabase.from('chat_messages').insert({
      member_id: profileId,
      role: 'user',
      content: message,
    })

    const stream = ndjsonStreamFromEvents(
      gymStreamEvents(systemPrompt, history, message, req.signal),
      async (fullText) => {
        await supabase.from('chat_messages').insert({
          member_id: profileId,
          role: 'assistant',
          content: fullText,
        })
      },
    )

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (err) {
    await logError('chat', err, { severity: 'error' })
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
