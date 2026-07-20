import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { CORE_QUESTION_MAP, FOLLOWUP_QUESTIONS, OPTIONAL_NOTE_MAX_LENGTH, type FollowUpRuleKey } from '@/lib/checkins/questions'
import { determineFollowups, MAX_FOLLOWUPS, type CoreAnswers } from '@/lib/checkins/followupRules'
import { normalizeScore } from '@/lib/checkins/normalize'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState, type RecentFeedback } from '@/lib/services/memberState'
import { evaluateMemberSignals } from '@/lib/services/signals'
import { evaluateMemberMemories } from '@/lib/services/memberMemory'

const RULE_KEYS = Object.keys(FOLLOWUP_QUESTIONS) as [FollowUpRuleKey, ...FollowUpRuleKey[]]

const CompleteCheckinSchema = z.object({
  answers: z.object({
    energy: z.number().int().min(1).max(5),
    recovery: z.number().int().min(1).max(5),
    soreness: z.number().int().min(1).max(5),
    workout_difficulty: z.number().int().min(1).max(5),
    nutrition_adherence: z.number().int().min(1).max(5),
  }),
  followups: z
    .array(z.object({ ruleKey: z.enum(RULE_KEYS), answer: z.string().min(1).max(200) }))
    .max(MAX_FOLLOWUPS)
    .optional(),
  optionalNote: z.string().max(OPTIONAL_NOTE_MAX_LENGTH).nullable().optional(),
})

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`checkin-complete:${requestingUser.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const rawBody = await req.json().catch(() => null)
    const parsed = CompleteCheckinSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid check-in data — ' + parsed.error.message }, { status: 400 })
    }
    const { answers, optionalNote } = parsed.data
    const submittedFollowups = parsed.data.followups ?? []

    const supabase = createServiceClient()
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const { data: checkin, error: checkinError } = await supabase
      .from('weekly_checkins')
      .select('id, member_id, completed_at')
      .eq('id', params.id)
      .maybeSingle()
    if (checkinError) return NextResponse.json({ error: checkinError.message }, { status: 500 })
    if (!checkin) return NextResponse.json({ error: 'Check-in not found' }, { status: 404 })
    if (checkin.member_id !== profile.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // Idempotent: a retried "complete" call after success just returns the
    // already-completed row rather than reprocessing/erroring.
    if (checkin.completed_at) {
      const { data: already } = await supabase.from('weekly_checkins').select('*').eq('id', params.id).single()
      return NextResponse.json({ success: true, checkin: already, alreadyCompleted: true })
    }

    // Integrity check: only accept follow-up answers for rules that the
    // submitted core answers actually trigger — a client can't submit an
    // answer to a question it was never eligible to be asked.
    const expectedRuleKeys = new Set(determineFollowups(answers as CoreAnswers).map(q => q.ruleKey))
    const acceptedFollowups = submittedFollowups.filter(f => expectedRuleKeys.has(f.ruleKey))
    for (const f of acceptedFollowups) {
      const question = FOLLOWUP_QUESTIONS[f.ruleKey]
      if (!question.options.includes(f.answer)) {
        return NextResponse.json({ error: `Invalid answer for ${f.ruleKey}` }, { status: 400 })
      }
    }

    const scores = {
      energy_raw: answers.energy,
      energy_score: normalizeScore(answers.energy, CORE_QUESTION_MAP.energy.direction),
      recovery_raw: answers.recovery,
      recovery_score: normalizeScore(answers.recovery, CORE_QUESTION_MAP.recovery.direction),
      soreness_raw: answers.soreness,
      soreness_score: normalizeScore(answers.soreness, CORE_QUESTION_MAP.soreness.direction),
      workout_difficulty_raw: answers.workout_difficulty,
      workout_difficulty_score: normalizeScore(answers.workout_difficulty, CORE_QUESTION_MAP.workout_difficulty.direction),
      nutrition_adherence_raw: answers.nutrition_adherence,
      nutrition_adherence_score: normalizeScore(answers.nutrition_adherence, CORE_QUESTION_MAP.nutrition_adherence.direction),
    }

    const { data: updated, error: updateError } = await supabase
      .from('weekly_checkins')
      .update({ ...scores, optional_note: optionalNote || null, completed_at: new Date().toISOString() })
      .eq('id', params.id)
      .select('*')
      .single()

    if (updateError || !updated) {
      await logError('checkins:complete', updateError?.message || 'update returned no row', { severity: 'error', context: { checkinId: params.id } })
      return NextResponse.json({ error: 'Failed to complete check-in: ' + (updateError?.message || 'unknown error') }, { status: 500 })
    }

    if (acceptedFollowups.length > 0) {
      const { error: responsesError } = await supabase.from('weekly_checkin_responses').insert(
        acceptedFollowups.map(f => ({
          checkin_id: params.id,
          gym_id: profile.gym_id,
          member_id: profile.id,
          question_key: FOLLOWUP_QUESTIONS[f.ruleKey].questionKey,
          question_type: 'multiple_choice',
          question_text: FOLLOWUP_QUESTIONS[f.ruleKey].text,
          answer_value: f.answer,
          normalized_value: null,
          response_metadata: { triggered_by: FOLLOWUP_QUESTIONS[f.ruleKey].triggeredBy, rule: f.ruleKey },
        })),
      )
      // Non-fatal: the core check-in is already saved and complete; losing a
      // follow-up answer must never surface as a failed check-in to the member.
      if (responsesError) {
        await logError('checkins:complete:responses', responsesError.message, { severity: 'warning', context: { checkinId: params.id } })
      }
    }

    const recentFeedback: RecentFeedback = {
      checkin_id: updated.id,
      energy: updated.energy_score,
      recovery: updated.recovery_score,
      soreness: updated.soreness_score,
      workout_difficulty: updated.workout_difficulty_score,
      nutrition_adherence: updated.nutrition_adherence_score,
    }

    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'checkin.completed',
      memberId: profile.id,
      gymId: profile.gym_id,
      payload: { weekly_checkin_id: updated.id },
      actorType: 'member',
      actorId: profile.id,
      source: 'checkin-service',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(
        supabase,
        {
          id: emitResult.event.id,
          member_id: profile.id,
          gym_id: profile.gym_id,
          event_type: 'checkin.completed',
          event_data: emitResult.event.event_data,
          occurred_at: emitResult.event.occurred_at,
        },
        { recentFeedback },
      )
      // Non-fatal, deterministic pattern detection — never blocks the
      // member's check-in from completing. Only the signal types
      // check-in data can actually affect (see lib/signals/registry.ts).
      await evaluateMemberSignals(supabase, profile.id, [
        'recovery.concern', 'soreness.high', 'energy.low',
        'workout.too_difficult', 'workout.too_easy', 'nutrition.adherence_low',
        'consistency.positive',
      ]).catch(err => logError('signals:checkin-trigger', err, { severity: 'warning', memberId: profile.id }))
      // Runs after signal evaluation so any newly-active/resolved signal is
      // already reflected — non-fatal, never blocks check-in completion.
      await evaluateMemberMemories(supabase, profile.id)
        .catch(err => logError('memory:checkin-trigger', err, { severity: 'warning', memberId: profile.id }))
    }

    return NextResponse.json({ success: true, checkin: updated, alreadyCompleted: false })
  } catch (err) {
    await logError('checkins:complete', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}
