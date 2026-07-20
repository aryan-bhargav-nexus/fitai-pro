import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { chatWithAI } from '@/lib/gemini'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { buildMemberContext, detectLevel3 } from '@/lib/services/memory'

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

    const { message, memberId } = await req.json()

    if (!message || !memberId) {
      return NextResponse.json({ error: 'message and memberId are required' }, { status: 400 })
    }

    if (requestingUser.id !== memberId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Level 3: block messages containing medical/injury keywords
    if (detectLevel3(message)) {
      return NextResponse.json({
        error: 'Your message contains health-related keywords (injury, medication, pregnancy, etc.). Please consult a qualified medical professional for these matters. I can only assist with general fitness and nutrition questions.',
        level3Blocked: true,
      }, { status: 422 })
    }

    const supabase = createServiceClient()

    // DB foreign keys reference profiles.id, so resolve it from the auth user id
    const profileRes = await supabase.from('profiles').select('*').eq('user_id', memberId).eq('is_primary', true).single()
    const profile = profileRes.data
    const profileId = profile?.id

    const [memberContext, historyRes, promptRes] = await Promise.all([
      buildMemberContext(supabase, profileId),
      supabase.from('chat_messages').select('role, content').eq('member_id', profileId).order('created_at', { ascending: true }).limit(20),
      supabase.from('ai_prompts').select('system_prompt').eq('name', 'ai_trainer').single(),
    ])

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
