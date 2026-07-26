import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { chatWithAI } from '@/lib/gemini'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { buildMemberContext, detectLevel3 } from '@/lib/services/memory'
import { assembleTrainingMemory, serializeTrainingMemory } from '@/lib/services/trainingMemory'
import { resolveWorkoutMemberContext } from '@/lib/services/workout'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'

export const maxDuration = 300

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

    if (!message || !memberId) {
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

    // Level 3: block messages containing medical/injury keywords
    if (detectLevel3(message)) {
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
    // right now). Reuses the exact same resolver the workout/training-memory
    // system already uses, so this route and assembleTrainingMemory below
    // are guaranteed to resolve to the SAME profile — never a different one.
    const memberProfile = await resolveWorkoutMemberContext(supabase, requestingUser.id, 'gym')
    if (!memberProfile) {
      return NextResponse.json({ error: 'No Gym member profile found for this account' }, { status: 403 })
    }
    const profileId = memberProfile.id

    const [baseMemberContext, historyRes, promptRes, training] = await Promise.all([
      buildMemberContext(supabase, profileId),
      supabase.from('chat_messages').select('role, content').eq('member_id', profileId).order('created_at', { ascending: true }).limit(20),
      supabase.from('ai_prompts').select('system_prompt').eq('name', 'ai_trainer').single(),
      assembleTrainingMemory(supabase, requestingUser.id, 'gym', { activeContext }),
    ])

    const memberContext = `${baseMemberContext}\n\n--- Logged training history (what actually happened, not the plan) ---\n${serializeTrainingMemory(training)}`

    const history = (historyRes.data || []).map((m: { role: string; content: string }) => ({
      role: m.role as string,
      content: m.content as string,
    }))

    await supabase.from('chat_messages').insert({
      member_id: profileId,
      role: 'user',
      content: message,
    })

    const stream = await chatWithAI(
      message,
      memberContext,
      history,
      promptRes.data?.system_prompt
    )

    let fullResponse = ''
    const transformStream = new TransformStream({
      transform(chunk, controller) {
        const text = new TextDecoder().decode(chunk)
        fullResponse += text
        controller.enqueue(chunk)
      },
      async flush() {
        await supabase.from('chat_messages').insert({
          member_id: profileId,
          role: 'assistant',
          content: fullResponse,
        })
      },
    })

    return new Response(stream.pipeThrough(transformStream), {
      headers: {
        'Content-Type': 'text/event-stream',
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
