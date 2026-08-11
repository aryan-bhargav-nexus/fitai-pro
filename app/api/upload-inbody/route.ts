import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
import { captureServerEvent, captureErrorEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Throttle uploads: 15/user/10 min.
    if (!(await checkRateLimit(`upload-inbody:${requestingUser.id}`, 15, 10 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many uploads. Please try again shortly.' }, { status: 429 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const memberId = formData.get('memberId') as string | null
    // Phase 6.6: this route is shared across every product — a dual-context
    // caller may own more than one profiles row per user_id. An explicit
    // `audience` field (matching /api/generate-plans' pattern) lets an
    // Individual-context caller target their real Individual row; every
    // existing caller omits it and keeps resolving to the primary row,
    // exactly as this query always has (zero behavior change).
    const requestedAudience = formData.get('audience') as string | null

    if (!file || !memberId) {
      return NextResponse.json({ error: 'file and memberId are required' }, { status: 400 })
    }

    if (requestingUser.id !== memberId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Only image files are allowed' }, { status: 400 })
    }

    // Reject oversized uploads early (10 MB cap).
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be 10 MB or smaller' }, { status: 400 })
    }

    // Derive the extension from the already-validated MIME type rather than
    // the client-supplied filename — a filename is arbitrary attacker input,
    // while file.type is what everything downstream (Storage contentType,
    // extract-inbody's re-read of fileData.type) actually trusts. This also
    // guarantees the extension is always one of a real, known image type
    // instead of whatever truncated garbage a filename might contain.
    const extByMime: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/heic': 'heic',
      'image/heif': 'heif',
      'image/gif': 'gif',
    }
    const fileExt = extByMime[file.type.toLowerCase()] || 'jpg'
    const filePath = `inbody/${memberId}-${Date.now()}.${fileExt}`

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Service role client writes to the private bucket.
    const supabase = createServiceClient()
    const { error: uploadError } = await supabase.storage
      .from('inbody-images')
      .upload(filePath, buffer, { contentType: file.type, upsert: false })

    if (uploadError) {
      await captureErrorEvent({ category: 'upload_failure', distinctId: requestingUser.id, source: 'upload-inbody' })
      return safeErrorResponse('upload-inbody:storage', uploadError, "Couldn't upload your scan image. Please try again.", { memberId })
    }

    // Non-fatal: resolve profiles.id (member_events references profiles.id,
    // not the auth user id) and emit bca.uploaded. Never blocks the upload
    // response — the client's next step (extract-inbody) doesn't depend on this.
    const profileQuery = supabase.from('profiles').select('id, gym_id').eq('user_id', memberId)
    const { data: profile } = requestedAudience
      ? await profileQuery.eq('audience', requestedAudience).maybeSingle()
      : await profileQuery.eq('is_primary', true).maybeSingle()
    if (profile) {
      const emitResult = await emitMemberEvent(supabase, {
        eventType: 'bca.uploaded',
        memberId: profile.id,
        gymId: profile.gym_id,
        payload: { storage_path: filePath },
        actorType: 'member',
        actorId: profile.id,
        source: 'bca-upload',
      })
      if (emitResult.ok && !emitResult.duplicate) {
        await applyEventToMemberState(supabase, {
          id: emitResult.event.id,
          member_id: profile.id,
          gym_id: profile.gym_id,
          event_type: 'bca.uploaded',
          event_data: emitResult.event.event_data,
          occurred_at: emitResult.event.occurred_at,
        })
      }
      await captureServerEvent({
        event: POSTHOG_EVENTS.BcaUploaded,
        distinctId: requestingUser.id,
        properties: { gym_id: profile.gym_id },
      })
    }

    // The bucket is private — return the storage path, not a public URL. The
    // extract step downloads it server-side with the service role.
    return NextResponse.json({ path: filePath })
  } catch (err) {
    return safeErrorResponse('upload-inbody', err, "Couldn't upload your scan. Please try again.")
  }
}
