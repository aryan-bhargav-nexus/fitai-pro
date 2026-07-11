import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import { PAYLOAD_SCHEMAS, type MemberEventType, type PayloadFor } from '@/lib/events/types'
import { EVENT_REGISTRY, MAX_PAYLOAD_BYTES, isKnownEventType, isKnownSource, type EventSource } from '@/lib/events/registry'

export type ActorType = 'member' | 'trainer' | 'owner' | 'system' | 'ai'

export interface MemberEventRow {
  id: string
  member_id: string
  gym_id: string | null
  event_type: string
  event_version: number
  event_data: Record<string, unknown> | null
  actor_id: string | null
  actor_type: ActorType | null
  source: string | null
  idempotency_key: string | null
  occurred_at: string
  recorded_at: string
  created_at: string
}

export interface EmitEventInput<T extends MemberEventType> {
  eventType: T
  memberId: string
  gymId: string | null
  payload: PayloadFor<T>
  actorType: ActorType
  source: EventSource
  actorId?: string | null
  /** Defaults to now(). Only pass this when backdating a genuinely late-arriving event. */
  occurredAt?: string
  /** Overrides the registry's default idempotency-key generator for this call. */
  idempotencyKey?: string | null
}

export type EmitEventResult =
  | { ok: true; duplicate: false; event: MemberEventRow }
  | { ok: true; duplicate: true; event: null }
  | { ok: false; error: string }

/**
 * The single, mandatory way Vytal creates a member event. Never fire-and-forget:
 * always returns a result the caller can inspect, and always logs genuine
 * failures to error_logs. A duplicate idempotency key is treated as success
 * (the logical event already exists), not an error.
 */
export async function emitMemberEvent<T extends MemberEventType>(
  supabase: SupabaseClient,
  input: EmitEventInput<T>,
): Promise<EmitEventResult> {
  const { eventType, memberId, gymId, payload, actorType, source, actorId, occurredAt, idempotencyKey } = input

  if (!isKnownEventType(eventType)) {
    const error = `Unknown event type: ${eventType}`
    await logError('events:emit', error, { severity: 'error', context: { eventType, memberId } })
    return { ok: false, error }
  }
  if (!memberId) {
    const error = 'memberId is required to emit a member event'
    await logError('events:emit', error, { severity: 'error', context: { eventType } })
    return { ok: false, error }
  }
  if (!isKnownSource(source)) {
    const error = `Unknown event source: ${source}`
    await logError('events:emit', error, { severity: 'error', context: { eventType, memberId, source } })
    return { ok: false, error }
  }

  const schema = PAYLOAD_SCHEMAS[eventType]
  const parsed = schema.safeParse(payload)
  if (!parsed.success) {
    const error = `Invalid payload for ${eventType}: ${parsed.error.message}`
    await logError('events:emit', error, {
      severity: 'error',
      context: { eventType, memberId, payloadKeys: Object.keys(payload as object) },
    })
    return { ok: false, error }
  }

  const serialized = JSON.stringify(parsed.data)
  if (serialized.length > MAX_PAYLOAD_BYTES) {
    // Non-fatal: this should never happen given Phase 1 payloads are all
    // reference identifiers, but it's cheap insurance against a future
    // payload accidentally growing to hold real content.
    await logError('events:emit', 'Event payload exceeds soft size guardrail', {
      severity: 'warning',
      context: { eventType, memberId, bytes: serialized.length },
    })
  }

  const resolvedIdempotencyKey =
    idempotencyKey !== undefined ? idempotencyKey : EVENT_REGISTRY[eventType].idempotencyKey(memberId, parsed.data)

  const { data, error } = await supabase
    .from('member_events')
    .insert({
      member_id: memberId,
      gym_id: gymId ?? null,
      event_type: eventType,
      event_version: 1,
      event_data: parsed.data,
      actor_id: actorId ?? null,
      actor_type: actorType,
      source,
      idempotency_key: resolvedIdempotencyKey,
      occurred_at: occurredAt ?? new Date().toISOString(),
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') {
      // The logically-identical event already exists — idempotent success,
      // not a failure. Nothing to log as an error; this is the dedup path
      // working as designed.
      console.info(`[events] duplicate suppressed: ${eventType} key=${resolvedIdempotencyKey}`)
      return { ok: true, duplicate: true, event: null }
    }
    await logError('events:emit', error.message, {
      severity: 'error',
      context: { eventType, memberId, gymId },
    })
    return { ok: false, error: error.message }
  }

  return { ok: true, duplicate: false, event: data as MemberEventRow }
}
