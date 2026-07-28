import { z } from 'zod'

// Phase 1 member event payloads.
//
// Principle: reference identifiers and minimal deltas only. Never embed a
// complete profile, BCA report, workout/nutrition plan, or AI conversation
// here — the full content already lives in its own source-of-truth table
// (profiles / inbody_reports / plans / plan_versions); the event just points
// at it. See docs/architecture/events-and-state.md for the full rationale.

export const MemberCreatedPayload = z.object({
  creation_method: z.enum([
    'signup_individual', 'staff_created',
    // Phase 6.6 — multi-product identity: a second product-context row
    // added to an ALREADY EXISTING auth identity, never a new auth user.
    'individual_add_context', 'staff_created_linked_existing_identity',
  ]),
})
export type MemberCreatedPayload = z.infer<typeof MemberCreatedPayload>

export const ProfileCompletedPayload = z.object({
  // The profiles.updated_at value produced by this save — used to build a
  // deterministic idempotency key and to reason about event ordering.
  profile_updated_at: z.string(),
})
export type ProfileCompletedPayload = z.infer<typeof ProfileCompletedPayload>

export const BcaUploadedPayload = z.object({
  storage_path: z.string().min(1),
})
export type BcaUploadedPayload = z.infer<typeof BcaUploadedPayload>

export const BcaProcessedPayload = z.object({
  inbody_report_id: z.string().uuid(),
})
export type BcaProcessedPayload = z.infer<typeof BcaProcessedPayload>

export const PlanGeneratedPayload = z.object({
  plan_id: z.string().uuid(),
  plan_version_id: z.string().uuid().nullable(),
  generation_source: z.enum(['onboarding', 'profile_update']),
})
export type PlanGeneratedPayload = z.infer<typeof PlanGeneratedPayload>

export const PlanEditedPayload = z.object({
  plan_id: z.string().uuid(),
  previous_version_id: z.string().uuid().nullable(),
  new_version_id: z.string().uuid().nullable(),
  change_source: z.enum(['ai_generation', 'gym_owner', 'trainer', 'super_admin', 'ai_recommendation']),
  // Phase 3D — set only for a VYRA-driven controlled action (never a staff
  // edit). This is the field the action executor's idempotency-key override
  // is derived from; it is a reference id only, not itself load-bearing for
  // dedup (the caller always supplies an explicit idempotencyKey).
  action_id: z.string().uuid().optional(),
})
export type PlanEditedPayload = z.infer<typeof PlanEditedPayload>

export const AttendanceCheckedInPayload = z.object({
  attendance_log_id: z.string().uuid(),
  check_in_date: z.string(),
  method: z.enum(['qr', 'manual', 'request']),
})
export type AttendanceCheckedInPayload = z.infer<typeof AttendanceCheckedInPayload>

// Phase 2 — Weekly Check-Ins. Deliberately just a reference id each — the
// full structured responses live in weekly_checkins/weekly_checkin_responses,
// never duplicated into the event payload.
export const CheckinStartedPayload = z.object({
  weekly_checkin_id: z.string().uuid(),
})
export type CheckinStartedPayload = z.infer<typeof CheckinStartedPayload>

export const CheckinCompletedPayload = z.object({
  weekly_checkin_id: z.string().uuid(),
})
export type CheckinCompletedPayload = z.infer<typeof CheckinCompletedPayload>

// Phase 3 — deterministic Pattern Detection. signal_type is deliberately a
// plain string, not a z.enum of lib/signals/types.ts's SIGNAL_TYPES — that
// would make types.ts depend on this file (or vice versa) for no real
// benefit, since lib/services/signals.ts already only ever calls
// emitMemberEvent with a value it just validated against SIGNAL_TYPES itself.
export const SignalSeveritySchema = z.enum(['info', 'low', 'medium', 'high'])

export const SignalCreatedPayload = z.object({
  signal_id: z.string().uuid(),
  signal_type: z.string(),
  severity: SignalSeveritySchema,
})
export type SignalCreatedPayload = z.infer<typeof SignalCreatedPayload>

export const SignalUpdatedPayload = z.object({
  signal_id: z.string().uuid(),
  signal_type: z.string(),
  previous_severity: SignalSeveritySchema,
  new_severity: SignalSeveritySchema,
})
export type SignalUpdatedPayload = z.infer<typeof SignalUpdatedPayload>

export const SignalResolvedPayload = z.object({
  signal_id: z.string().uuid(),
  signal_type: z.string(),
})
export type SignalResolvedPayload = z.infer<typeof SignalResolvedPayload>

// Phase 4 — Trainer Intelligence workflow actions. Minimal, reference-only
// payloads, same shape as the signal.* events: a workflow_action_id lets a
// future reader join back to trainer_signal_actions for the full row
// without the event payload itself ever holding the trainer's note text.
export const IntelligenceAcknowledgedPayload = z.object({
  signal_id: z.string().uuid(),
  workflow_action_id: z.string().uuid(),
})
export type IntelligenceAcknowledgedPayload = z.infer<typeof IntelligenceAcknowledgedPayload>

export const IntelligenceActionedPayload = z.object({
  signal_id: z.string().uuid(),
  workflow_action_id: z.string().uuid(),
})
export type IntelligenceActionedPayload = z.infer<typeof IntelligenceActionedPayload>

export const IntelligenceDismissedPayload = z.object({
  signal_id: z.string().uuid(),
  workflow_action_id: z.string().uuid(),
})
export type IntelligenceDismissedPayload = z.infer<typeof IntelligenceDismissedPayload>

// Phase 5A — Member Memory lifecycle events. Minimal, reference-only
// payloads — never the memory's value/label itself, only enough to join
// back to member_memories for the full row.
export const MemoryCreatedPayload = z.object({
  memory_id: z.string().uuid(),
  memory_type: z.string(),
  memory_key: z.string(),
})
export type MemoryCreatedPayload = z.infer<typeof MemoryCreatedPayload>

export const MemoryReinforcedPayload = z.object({
  memory_id: z.string().uuid(),
  memory_type: z.string(),
  memory_key: z.string(),
})
export type MemoryReinforcedPayload = z.infer<typeof MemoryReinforcedPayload>

export const MemoryWeakenedPayload = z.object({
  memory_id: z.string().uuid(),
  memory_type: z.string(),
  memory_key: z.string(),
})
export type MemoryWeakenedPayload = z.infer<typeof MemoryWeakenedPayload>

export const MemorySupersededPayload = z.object({
  memory_id: z.string().uuid(),
  memory_type: z.string(),
  memory_key: z.string(),
})
export type MemorySupersededPayload = z.infer<typeof MemorySupersededPayload>

export const MemoryRetiredPayload = z.object({
  memory_id: z.string().uuid(),
  memory_type: z.string(),
  memory_key: z.string(),
})
export type MemoryRetiredPayload = z.infer<typeof MemoryRetiredPayload>

// Phase 2C — Workout Logging. Reference-only, same principle as every event
// above: the full session/exercise/set data already lives in workout_sessions
// et al. (see supabase/workout-logging.sql) — the event just points at it.
// Deliberately no per-set event (Part 17): raw set data already exists in
// workout_sets, and a set-level event for every log/edit would be exactly
// the high-frequency noise the Phase 1 event vocabulary was designed to avoid.
export const WorkoutStartedPayload = z.object({
  session_id: z.string().uuid(),
})
export type WorkoutStartedPayload = z.infer<typeof WorkoutStartedPayload>

export const WorkoutCompletedPayload = z.object({
  session_id: z.string().uuid(),
})
export type WorkoutCompletedPayload = z.infer<typeof WorkoutCompletedPayload>

export const WorkoutAbandonedPayload = z.object({
  session_id: z.string().uuid(),
})
export type WorkoutAbandonedPayload = z.infer<typeof WorkoutAbandonedPayload>

export const PAYLOAD_SCHEMAS = {
  'member.created': MemberCreatedPayload,
  'profile.completed': ProfileCompletedPayload,
  'bca.uploaded': BcaUploadedPayload,
  'bca.processed': BcaProcessedPayload,
  'plan.generated': PlanGeneratedPayload,
  'plan.edited': PlanEditedPayload,
  'attendance.checked_in': AttendanceCheckedInPayload,
  'checkin.started': CheckinStartedPayload,
  'checkin.completed': CheckinCompletedPayload,
  'signal.created': SignalCreatedPayload,
  'signal.updated': SignalUpdatedPayload,
  'signal.resolved': SignalResolvedPayload,
  'intelligence.acknowledged': IntelligenceAcknowledgedPayload,
  'intelligence.actioned': IntelligenceActionedPayload,
  'intelligence.dismissed': IntelligenceDismissedPayload,
  'memory.created': MemoryCreatedPayload,
  'memory.reinforced': MemoryReinforcedPayload,
  'memory.weakened': MemoryWeakenedPayload,
  'memory.superseded': MemorySupersededPayload,
  'memory.retired': MemoryRetiredPayload,
  'workout.started': WorkoutStartedPayload,
  'workout.completed': WorkoutCompletedPayload,
  'workout.abandoned': WorkoutAbandonedPayload,
} as const

export type MemberEventType = keyof typeof PAYLOAD_SCHEMAS

export type PayloadFor<T extends MemberEventType> = z.infer<(typeof PAYLOAD_SCHEMAS)[T]>
