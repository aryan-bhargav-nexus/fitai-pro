import { MemberEventType, PAYLOAD_SCHEMAS, PayloadFor } from './types'

// The complete, approved Phase 1 member event vocabulary. Adding a new event
// type is a code change here (+ a payload schema in types.ts) — deliberately
// NOT a database migration (member_events.event_type has no CHECK constraint).
//
// "domain" groups events for future querying (e.g. a Trainer Intelligence
// Feed asking "what changed for this member") — informational only in Phase 1.

export interface EventTypeDefinition<T extends MemberEventType> {
  domain: 'lifecycle' | 'body_composition' | 'plan' | 'attendance' | 'checkin' | 'signal' | 'intelligence' | 'memory' | 'workout'
  description: string
  /** Deterministic idempotency key for this event, or null if one call site
   *  can't reasonably produce a stable key for it. */
  idempotencyKey: (memberId: string, payload: PayloadFor<T>) => string | null
}

export const EVENT_REGISTRY: { [K in MemberEventType]: EventTypeDefinition<K> } = {
  'member.created': {
    domain: 'lifecycle',
    description: 'A new member profile was created (self-signup or staff-provisioned). Member-role profiles only — not gym owners/trainers/admins.',
    idempotencyKey: (memberId) => `member.created:${memberId}`,
  },
  'profile.completed': {
    domain: 'lifecycle',
    description: 'The member submitted their onboarding/profile questionnaire via the server-side profile-completion endpoint.',
    idempotencyKey: (memberId, payload) => `profile.completed:${memberId}:${payload.profile_updated_at}`,
  },
  'bca.uploaded': {
    domain: 'body_composition',
    description: 'A BCA/InBody scan image was uploaded to private storage.',
    idempotencyKey: (_memberId, payload) => `bca.uploaded:${payload.storage_path}`,
  },
  'bca.processed': {
    domain: 'body_composition',
    description: 'A BCA/InBody scan was processed (AI extraction attempted, successfully or not) and a new inbody_reports row exists.',
    idempotencyKey: (_memberId, payload) => `bca.processed:${payload.inbody_report_id}`,
  },
  'plan.generated': {
    domain: 'plan',
    description: 'A new current plan (assessment + workout + nutrition) was generated and became the member\'s current_plan_id.',
    idempotencyKey: (_memberId, payload) => `plan.generated:${payload.plan_id}`,
  },
  'plan.edited': {
    domain: 'plan',
    description: 'Staff manually edited a member\'s plan; a new plan_versions row was created.',
    idempotencyKey: (_memberId, payload) => (payload.new_version_id ? `plan.edited:${payload.new_version_id}` : null),
  },
  'attendance.checked_in': {
    domain: 'attendance',
    description: 'A member\'s gym check-in request was approved by staff.',
    idempotencyKey: (_memberId, payload) => `attendance.checked_in:${payload.attendance_log_id}`,
  },
  'checkin.started': {
    domain: 'checkin',
    description: 'A member started a weekly check-in cycle.',
    idempotencyKey: (_memberId, payload) => `checkin.started:${payload.weekly_checkin_id}`,
  },
  'checkin.completed': {
    domain: 'checkin',
    description: 'A member completed a weekly check-in cycle.',
    idempotencyKey: (_memberId, payload) => `checkin.completed:${payload.weekly_checkin_id}`,
  },
  'signal.created': {
    domain: 'signal',
    description: 'Deterministic pattern detection created a new active signal for a member.',
    idempotencyKey: (_memberId, payload) => `signal.created:${payload.signal_id}`,
  },
  'signal.updated': {
    // No generically-safe default: a static formula from signal_id + the two
    // severities could collide with a LATER, genuinely separate transition
    // through the same severity pair (e.g. medium->high, then later
    // high->medium->high again). lib/services/signals.ts always supplies an
    // explicit idempotencyKey (signal_id + the reconciliation timestamp)
    // instead of relying on this default.
    domain: 'signal',
    description: 'An active signal\'s severity materially changed (never emitted for a re-confirmation at the same severity).',
    idempotencyKey: () => null,
  },
  'signal.resolved': {
    domain: 'signal',
    description: 'A previously active signal no longer meets its detection rule and was resolved.',
    idempotencyKey: (_memberId, payload) => `signal.resolved:${payload.signal_id}`,
  },
  // No generically-safe default for any of the three intelligence.* events:
  // trainer_signal_actions is "one row per signal", so workflow_action_id
  // (the row id) stays IDENTICAL across a signal's later transitions (e.g.
  // acknowledged -> actioned -> dismissed all update the same row). A static
  // key from workflow_action_id alone would make the second transition
  // collide with the first and be silently dropped as a duplicate — the
  // same class of bug already fixed for signal.updated in Phase 3.
  // lib/services/trainerIntelligence.ts always supplies an explicit key
  // (workflow_action_id + status + timestamp) instead of relying on a default.
  'intelligence.acknowledged': {
    domain: 'intelligence',
    description: 'A trainer/gym owner reviewed a signal in the Trainer Intelligence Feed.',
    idempotencyKey: () => null,
  },
  'intelligence.actioned': {
    domain: 'intelligence',
    description: 'A trainer/gym owner reported taking an external action in response to a signal.',
    idempotencyKey: () => null,
  },
  'intelligence.dismissed': {
    domain: 'intelligence',
    description: 'A trainer/gym owner dismissed a signal from the attention queue (does not resolve the underlying signal).',
    idempotencyKey: () => null,
  },
  'memory.created': {
    domain: 'memory',
    description: 'Deterministic memory evaluation created a new active member memory.',
    idempotencyKey: (_memberId, payload) => `memory.created:${payload.memory_id}`,
  },
  // No generically-safe default for reinforced/weakened: member_memories is
  // "one current row per (member, type, key)", so memory_id stays IDENTICAL
  // across a memory's later reinforcement/weakening transitions — the same
  // collision class already fixed for signal.updated/intelligence.*.
  // lib/services/memberMemory.ts always supplies an explicit key (memory_id
  // + the reconciliation timestamp) instead of relying on a default.
  'memory.reinforced': {
    domain: 'memory',
    description: 'New, genuinely unique evidence reinforced an existing active/weakened memory.',
    idempotencyKey: () => null,
  },
  'memory.weakened': {
    domain: 'memory',
    description: "A memory's confidence dropped below the active threshold (contradiction or staleness) — may recur if later reinforced back to active and weakened again.",
    idempotencyKey: () => null,
  },
  'memory.superseded': {
    domain: 'memory',
    description: 'A newer authoritative profile value replaced this memory; a new active memory now holds the current value. Terminal — a memory is only ever superseded once.',
    idempotencyKey: (_memberId, payload) => `memory.superseded:${payload.memory_id}`,
  },
  'memory.retired': {
    domain: 'memory',
    description: 'A weakened memory reached zero confidence and is no longer considered current. Terminal.',
    idempotencyKey: (_memberId, payload) => `memory.retired:${payload.memory_id}`,
  },
  // Phase 2C — high-level workout lifecycle only (Part 17): no event per set
  // logged/edited/deleted — that detail already lives in workout_sets and a
  // per-set event would recreate exactly the noisy vocabulary Phase 1 was
  // designed to avoid. A session can only ever be started once (the DB's
  // one-in-progress-per-member index), completed once, or abandoned once, so
  // session_id alone is a safe, permanent idempotency key for all three —
  // unlike signal.updated/intelligence.*/memory.reinforced, there is no
  // "same session, later distinct transition" case to worry about.
  'workout.started': {
    domain: 'workout',
    description: 'A member started a new workout session (Individual, snapshotted from their current plan).',
    idempotencyKey: (_memberId, payload) => `workout.started:${payload.session_id}`,
  },
  'workout.completed': {
    domain: 'workout',
    description: 'A member marked a workout session completed.',
    idempotencyKey: (_memberId, payload) => `workout.completed:${payload.session_id}`,
  },
  'workout.abandoned': {
    domain: 'workout',
    description: 'A member abandoned an in-progress workout session without completing it.',
    idempotencyKey: (_memberId, payload) => `workout.abandoned:${payload.session_id}`,
  },
}

export function isKnownEventType(eventType: string): eventType is MemberEventType {
  return Object.prototype.hasOwnProperty.call(PAYLOAD_SCHEMAS, eventType)
}

// Stable, closed set of emission-site names. Prevents "arbitrary dynamic
// strings" from becoming de facto source values (per the approved design).
export const EVENT_SOURCES = [
  'signup-individual',
  'individual-add-context',
  'create-member',
  'onboarding',
  'bca-upload',
  'bca-processing',
  'plan-generation',
  'plan-service',
  'attendance-service',
  'checkin-service',
  'signal-detection',
  'trainer-intelligence',
  'memory-evaluation',
  'workout-service',
  'vyra-mutation',
] as const
export type EventSource = (typeof EVENT_SOURCES)[number]

export function isKnownSource(source: string): source is EventSource {
  return (EVENT_SOURCES as readonly string[]).includes(source)
}

// Soft guardrail against a future caller accidentally stuffing a large blob
// into a payload (payloads should only ever hold references + small deltas).
export const MAX_PAYLOAD_BYTES = 4096
