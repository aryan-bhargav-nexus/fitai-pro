import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { extractInBodyFromImage } from '@/lib/gemini'
import { logError } from '@/lib/error-logger'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
import { evaluateMemberSignals } from '@/lib/services/signals'
import { evaluateMemberMemories } from '@/lib/services/memberMemory'
import { captureServerEvent, captureErrorEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Throttle AI extraction: 10/user/10 min.
    if (!(await checkRateLimit(`extract-inbody:${requestingUser.id}`, 10, 10 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 })
    }

    // `path` is the private-bucket storage path from /api/upload-inbody.
    // (Legacy callers may still send `imageUrl`; we derive the path from it.)
    const body = await req.json()
    const memberId: string | undefined = body.memberId
    let path: string | undefined = body.path
    // Phase 6.6: this route is shared across every product — a dual-context
    // caller may own more than one profiles row per user_id. An explicit
    // `audience` field (matching /api/generate-plans' pattern) lets an
    // Individual-context caller target their real Individual row; every
    // existing caller omits it and keeps resolving to the primary row,
    // exactly as this query always has (zero behavior change).
    const requestedAudience: string | undefined = body.audience

    if (!path && typeof body.imageUrl === 'string') {
      const m = body.imageUrl.match(/inbody\/[^?]+/)
      if (m) path = m[0]
    }

    if (!path || !memberId) {
      return NextResponse.json({ error: 'path and memberId are required' }, { status: 400 })
    }

    if (requestingUser.id !== memberId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // The object must belong to this member (path is 'inbody/<uid>-...').
    if (!path.startsWith(`inbody/${memberId}-`)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const supabase = createServiceClient()

    await captureServerEvent({ event: POSTHOG_EVENTS.BcaProcessingStarted, distinctId: requestingUser.id })

    // Download from the private bucket server-side — no public URL is ever exposed.
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('inbody-images')
      .download(path)
    if (downloadError || !fileData) {
      return NextResponse.json({ error: 'Failed to fetch image from storage' }, { status: 400 })
    }

    const imageBuffer = await fileData.arrayBuffer()
    const imageBase64 = Buffer.from(imageBuffer).toString('base64')
    const contentType = fileData.type || 'image/jpeg'

    // Attempt AI extraction — fall back to nulls so the flow never blocks the client
    let metrics: Record<string, number | null> = {
      weight_kg: null, smm_kg: null, body_fat_percentage: null,
      bmi: null, bmr_kcal: null, visceral_fat: null, inbody_score: null,
    }
    try {
      metrics = await extractInBodyFromImage(imageBase64, contentType)
    } catch (aiErr) {
      await logError('extract-inbody:gemini', aiErr, { severity: 'warning', context: { memberId } })
      await captureErrorEvent({ category: 'ai_failure', distinctId: requestingUser.id, source: 'extract-inbody' })
    }

    // DB foreign keys reference profiles.id, so resolve it from the auth user id
    const profileQuery = supabase.from('profiles').select('id, gym_id').eq('user_id', memberId)
    const { data: profile, error: profileError } = requestedAudience
      ? await profileQuery.eq('audience', requestedAudience).single()
      : await profileQuery.eq('is_primary', true).single()
    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found for this member' }, { status: 404 })
    }

    const { data, error } = await supabase
      .from('inbody_reports')
      .insert({
        member_id: profile.id,
        image_url: path, // store the private path; sign on read when displaying
        weight_kg: metrics.weight_kg,
        smm_kg: metrics.smm_kg,
        body_fat_percentage: metrics.body_fat_percentage,
        bmi: metrics.bmi,
        bmr_kcal: metrics.bmr_kcal,
        visceral_fat: metrics.visceral_fat,
        inbody_score: metrics.inbody_score,
      })
      .select()
      .single()

    if (error) {
      return safeErrorResponse('extract-inbody:save', error, "Couldn't save your body composition data. Please try again.", { memberId: profile.id })
    }

    // Non-fatal: "processed" means the pipeline ran and a report row exists —
    // true even when AI extraction fell back to nulls above.
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'bca.processed',
      memberId: profile.id,
      gymId: profile.gym_id,
      payload: { inbody_report_id: data.id },
      actorType: 'system',
      actorId: null,
      source: 'bca-processing',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: profile.id,
        gym_id: profile.gym_id,
        event_type: 'bca.processed',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
      // No-op for a brand-new member's very first scan (they aren't
      // lifecycle_status 'active' yet) — becomes meaningful on later
      // rescans, including resolving a previously-active overdue signal.
      await evaluateMemberSignals(supabase, profile.id, ['bca.reassessment_overdue'])
        .catch(err => logError('signals:bca-trigger', err, { severity: 'warning', memberId: profile.id }))
      await evaluateMemberMemories(supabase, profile.id)
        .catch(err => logError('memory:bca-trigger', err, { severity: 'warning', memberId: profile.id }))
      await captureServerEvent({
        event: POSTHOG_EVENTS.BcaProcessingCompleted,
        distinctId: requestingUser.id,
        properties: { gym_id: profile.gym_id, inbody_report_id: data.id },
      })
    }

    return NextResponse.json({ success: true, inbody: data })
  } catch (err) {
    return safeErrorResponse('extract-inbody', err, "Couldn't process your scan. Please try again.")
  }
}
