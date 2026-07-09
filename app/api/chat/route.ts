import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { chatWithAI } from '@/lib/gemini'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'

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

    const supabase = createServiceClient()

    // DB foreign keys reference profiles.id, so resolve it from the auth user id
    const profileRes = await supabase.from('profiles').select('*').eq('user_id', memberId).single()
    const profile = profileRes.data
    const profileId = profile?.id

    const [inbodyRes, plansRes, historyRes, promptRes] = await Promise.all([
      supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
      supabase.from('plans').select('trainer_assessment, workout_plan, nutrition_plan').eq('member_id', profileId).order('generated_at', { ascending: false }).limit(1).single(),
      supabase.from('chat_messages').select('role, content').eq('member_id', profileId).order('created_at', { ascending: true }).limit(20),
      supabase.from('ai_prompts').select('system_prompt').eq('name', 'ai_trainer').single(),
    ])

    const inbody = inbodyRes.data
    const plans = plansRes.data

    const memberContext = `
MEMBER: ${profile?.name || 'Unknown'} | Age: ${profile?.age || '?'} | Gender: ${profile?.gender || '?'}
GOAL: ${profile?.primary_goal || '?'} | Experience: ${profile?.training_experience || '?'} | Days/week: ${profile?.days_available || '?'}
INJURIES: ${profile?.injury_history || 'None'}
MEDICAL: ${profile?.medical_considerations || 'None'}

INBODY DATA:
- Weight: ${inbody?.weight_kg || '?'} kg
- Skeletal Muscle Mass: ${inbody?.smm_kg || '?'} kg
- Body Fat: ${inbody?.body_fat_percentage || '?'}%
- BMI: ${inbody?.bmi || '?'}
- BMR: ${inbody?.bmr_kcal || '?'} kcal
- Visceral Fat: ${inbody?.visceral_fat || '?'}
- InBody Score: ${inbody?.inbody_score || '?'}

TRAINER ASSESSMENT (summary):
${plans?.trainer_assessment?.substring(0, 500) || 'Not generated yet'}

WORKOUT PLAN (summary):
${plans?.workout_plan?.substring(0, 300) || 'Not generated yet'}

NUTRITION PLAN (summary):
${plans?.nutrition_plan?.substring(0, 300) || 'Not generated yet'}
`

    const history = (historyRes.data || []).map((m: any) => ({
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
