import type { SupabaseClient } from '@supabase/supabase-js'
import { getExerciseById, type TrackingModality } from '@/lib/individual/exerciseLibrary'
import { safeParseIndividualWorkoutPlan } from '@/lib/individual/planSchema'
import { getActiveBlock } from '@/lib/individual/splitLogic'
import { safeParseGymWorkoutPlan } from '@/lib/gym/planSchema'
import { calculateTrainingSummary, type TrainingSummary } from './trainingSummary'

export type { TrackingModality }

// Vytal — Workout Logging service layer (Phase 2C, generalized to Gym in
// Phase 2E). Every operation here takes the CALLER's own authenticated
// Supabase client (cookie-bound, RLS enforced) — never a service-role client
// (Part 18/16). RLS is the final security boundary; the member_id/ownership
// checks below are defense in depth on top of it, not a substitute for it.
// The one deliberate exception to "authenticated client only" is event
// emission (workout.started/completed/abandoned): member_events has no
// member-level INSERT policy in this codebase (only service_role/
// super_admin can insert — see plan-versioning.sql's member_events
// policies), so every existing event emission call site (checkins, plans,
// signals, memory) already uses a service-role client for that one write.
// This file stays free of that dependency entirely — event emission is the
// ROUTE layer's job, right after a service call succeeds, exactly mirroring
// app/api/checkins/start/route.ts. Reused unchanged for Gym (Part 17) — the
// resolved profile's audience already tells the event where it came from,
// so there is no gym_workout.started/etc.
//
// Phase 2E — every exported function now takes an explicit `context:
// WorkoutContext` parameter instead of assuming Individual. This is
// deliberately ONE set of shared operations, not startIndividualWorkout()/
// startGymWorkout() duplicates (Part 4) — `context` only ever selects WHICH
// of the caller's own profiles resolveWorkoutMemberContext resolves; it is
// a routing hint, never trusted as authorization (see that function's own
// comment). Every existing Individual call site is updated to pass
// context: 'individual' explicitly — behavior for Individual is unchanged.

// ============================================================
// Types
// ============================================================

export type WorkoutStatus = 'in_progress' | 'completed' | 'abandoned'
export type ExerciseStatus = 'pending' | 'completed' | 'skipped'
export type SourceSplit = 'split_a' | 'split_b'
export type SetType = 'working' | 'warmup' | 'drop'

// Phase 2E — the ONE thing every operation in this file must know before it
// can resolve "which of the caller's own profiles am I acting as." Not an
// authorization value by itself (auth.uid() + RLS still gate everything) —
// purely a routing hint the caller supplies, exactly like the pattern
// lib/identity/multiProduct.ts already established (Part 3): the browser
// says WHICH context it's operating in, the server independently re-derives
// the actual profiles row from auth.uid(), and a client can never make this
// resolve to someone else's row no matter what it sends.
export type WorkoutContext = 'individual' | 'gym'

export interface WorkoutSessionRow {
  id: string
  member_id: string
  gym_id: string | null
  plan_id: string | null
  plan_version_id: string | null
  audience: 'individual' | 'gym'
  source_day_label: string
  source_split: SourceSplit | null
  status: WorkoutStatus
  started_at: string
  completed_at: string | null
  abandoned_at: string | null
  last_activity_at: string
  notes: string | null
  created_at: string
  updated_at: string
}

/** Only the prescribed data actually useful for understanding a historical
 *  workout later — never the whole plan (Part 4). equipment/movement_pattern
 *  are catalog facts already derivable from exercise_id, so they're left out. */
export interface IndividualExercisePrescriptionSnapshot {
  sets: number
  reps: string
  rest_seconds: number
  effort: string
  progression: string
  intent: string
}

/** Phase 2E — the Gym/gym_v1 equivalent. Deliberately a DIFFERENT shape, not
 *  a superset with Individual-only fields left empty: gym_v1 plans (Phase
 *  2E.1) genuinely have no effort/progression/intent, and carry cue/
 *  muscle_group instead — matching lib/gym/planSchema.ts's
 *  GYM_EXERCISE_PRESCRIPTION_SCHEMA exactly, minus exercise_id/name (already
 *  stored on the parent row). Stored as opaque jsonb either way — see
 *  supabase/workout-logging.sql's column comment on `prescription`, which
 *  already documented this exact two-shape split back in Phase 2B. */
export interface GymExercisePrescriptionSnapshot {
  sets: number
  reps: string
  rest_seconds: number
  cue: string
  muscle_group: string
}

export type ExercisePrescriptionSnapshot = IndividualExercisePrescriptionSnapshot | GymExercisePrescriptionSnapshot

export interface WorkoutSessionExerciseRow {
  id: string
  session_id: string
  position: number
  exercise_id: string | null
  exercise_name: string
  tracking_modality: TrackingModality
  prescription: ExercisePrescriptionSnapshot
  status: ExerciseStatus
  skipped_reason: string | null
  created_at: string
  updated_at: string
}

export interface WorkoutSetRow {
  id: string
  session_exercise_id: string
  set_number: number
  set_type: SetType
  actual_load: number | null
  actual_reps: number | null
  actual_duration_seconds: number | null
  completed: boolean
  notes: string | null
  logged_at: string
  created_at: string
  updated_at: string
}

export interface WorkoutExerciseWithSets extends WorkoutSessionExerciseRow {
  sets: WorkoutSetRow[]
}

export interface WorkoutBundle {
  session: WorkoutSessionRow
  exercises: WorkoutExerciseWithSets[]
}

// "such as" in the Phase 2C brief — this is the full, deliberately closed
// set actually used below, not exhaustive of every conceivable failure.
// ACTIVE_WORKOUT_EXISTS is intentionally NOT one of these: a double-tapped
// Start Workout is resolved by resuming (see startWorkout's `resumed` flag),
// never surfaced to the client as an error (Part 5/20).
export type WorkoutErrorCode =
  | 'UNAUTHORIZED'
  | 'NO_WORKOUT_PLAN'
  | 'INVALID_DAY'
  | 'INVALID_EXERCISE'
  | 'NO_WORKOUT_FOUND'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_NOT_ACTIVE'
  | 'EXERCISE_NOT_FOUND'
  | 'SET_NOT_FOUND'
  | 'INVALID_MODALITY_DATA'
  | 'LEGACY_GYM_PLAN'
  | 'DB_ERROR'

export interface WorkoutError {
  ok: false
  code: WorkoutErrorCode
  message: string
}

export type WorkoutResult<T> = { ok: true; data: T } | WorkoutError

function err(code: WorkoutErrorCode, message: string): WorkoutError {
  return { ok: false, code, message }
}

// ============================================================
// Profile resolution — Part 3: never a generic "primary profile" shortcut,
// and never `is_primary`-based (Phase 2E Part 3/15): a dual-context identity
// legitimately owns both an Individual row and a Gym row, and which one is
// "primary" for login-routing purposes has nothing to do with which one a
// given workout request is actually operating as. `context` is supplied by
// the caller (ultimately the API route, from a client-sent hint) but is
// NEVER trusted as authorization by itself — it only selects WHICH of this
// authenticated user's own rows to resolve; the `.eq('user_id', userId)`
// clause (userId always comes from the server's own auth.getUser() call,
// never from the request body) is what actually scopes this to the caller.
// ============================================================

export interface WorkoutMemberProfile {
  id: string
  gym_id: string | null
  context: WorkoutContext
}

// Exported (Phase 2F safety cleanup) so other domains that need the SAME
// authoritative "which of this auth user's own profiles" answer — e.g.
// app/api/chat/route.ts's Gym AI Trainer — reuse this one resolver instead
// of growing a second, potentially-divergent copy (e.g. an is_primary-based
// shortcut, which is wrong here: a dual-context member's primary profile
// has nothing to do with which product they're actually acting as).
export async function resolveWorkoutMemberContext(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
): Promise<WorkoutMemberProfile | null> {
  const query = supabase.from('profiles').select('id, gym_id').eq('user_id', userId)

  if (context === 'individual') {
    const { data } = await query.eq('audience', 'individual').maybeSingle()
    return data ? { id: data.id, gym_id: data.gym_id, context } : null
  }

  // Gym context — Part 3/21 items 3/4: explicitly role='member'. A
  // gym_owner or trainer row has audience='gym' too, but must NEVER resolve
  // as a workout-logging identity through this path — owner/trainer access
  // to member workout logs is an explicitly separate, later, not-yet-built
  // feature (Part 16), not something that falls out of this resolver by
  // accident.
  const { data } = await query.eq('audience', 'gym').eq('role', 'member').maybeSingle()
  return data ? { id: data.id, gym_id: data.gym_id, context } : null
}

// ============================================================
// Shared read helpers
// ============================================================

async function fetchInProgressSession(supabase: SupabaseClient, memberId: string): Promise<WorkoutSessionRow | null> {
  const { data } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('member_id', memberId)
    .eq('status', 'in_progress')
    .maybeSingle()
  return (data as WorkoutSessionRow | null) ?? null
}

async function fetchBundle(supabase: SupabaseClient, session: WorkoutSessionRow): Promise<WorkoutBundle> {
  const { data: exerciseRows } = await supabase
    .from('workout_session_exercises')
    .select('*')
    .eq('session_id', session.id)
    .order('position', { ascending: true })
  const exercises = (exerciseRows ?? []) as WorkoutSessionExerciseRow[]

  const exerciseIds = exercises.map(e => e.id)
  const setsByExercise = new Map<string, WorkoutSetRow[]>()
  if (exerciseIds.length > 0) {
    const { data: setRows } = await supabase
      .from('workout_sets')
      .select('*')
      .in('session_exercise_id', exerciseIds)
      .order('set_number', { ascending: true })
    for (const s of (setRows ?? []) as WorkoutSetRow[]) {
      const list = setsByExercise.get(s.session_exercise_id) ?? []
      list.push(s)
      setsByExercise.set(s.session_exercise_id, list)
    }
  }

  return {
    session,
    exercises: exercises.map(e => ({ ...e, sets: setsByExercise.get(e.id) ?? [] })),
  }
}

/** A session_exercise plus its parent session, or null if the exercise
 *  itself doesn't exist (RLS-filtered rows resolve to null the same way a
 *  genuinely missing row does — never distinguishable from the caller's
 *  side, which is exactly the point: existence of another user's row is
 *  never confirmed). */
async function fetchExerciseAndSession(
  supabase: SupabaseClient,
  sessionExerciseId: string,
): Promise<{ exercise: WorkoutSessionExerciseRow; session: WorkoutSessionRow } | null> {
  const { data: exerciseRow } = await supabase
    .from('workout_session_exercises')
    .select('*')
    .eq('id', sessionExerciseId)
    .maybeSingle()
  if (!exerciseRow) return null
  const exercise = exerciseRow as WorkoutSessionExerciseRow

  const { data: sessionRow } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('id', exercise.session_id)
    .maybeSingle()
  if (!sessionRow) return null

  return { exercise, session: sessionRow as WorkoutSessionRow }
}

// ============================================================
// Part 7 — modality-aware set validation. Pure, no I/O — safe to unit test
// directly.
// ============================================================

export interface SetDataInput {
  actualLoad?: number | null
  actualReps?: number | null
  actualDurationSeconds?: number | null
}

export function validateSetDataForModality(
  modality: TrackingModality,
  input: SetDataInput,
): { ok: true } | { ok: false; message: string } {
  const load = input.actualLoad ?? null
  const reps = input.actualReps ?? null
  const duration = input.actualDurationSeconds ?? null

  if (load != null && load < 0) return { ok: false, message: 'Load cannot be negative' }
  if (reps != null && reps < 0) return { ok: false, message: 'Reps cannot be negative' }
  if (duration != null && duration < 0) return { ok: false, message: 'Duration cannot be negative' }

  switch (modality) {
    case 'load_reps':
      if (load == null || reps == null) return { ok: false, message: 'load_reps requires both load and reps' }
      if (duration != null) return { ok: false, message: 'load_reps does not track duration' }
      return { ok: true }
    case 'reps_only':
      // Never a fake "0 kg" — load must be absent entirely, not zeroed.
      if (reps == null) return { ok: false, message: 'reps_only requires reps' }
      if (load != null) return { ok: false, message: 'reps_only does not track load' }
      if (duration != null) return { ok: false, message: 'reps_only does not track duration' }
      return { ok: true }
    case 'duration':
      if (duration == null) return { ok: false, message: 'duration requires a duration value' }
      if (load != null) return { ok: false, message: 'duration does not track load' }
      if (reps != null) return { ok: false, message: 'duration does not track reps' }
      return { ok: true }
    case 'load_duration':
      if (load == null || duration == null) return { ok: false, message: 'load_duration requires both load and duration' }
      // Never a fake "0 reps" — reps must be absent entirely for a timed carry.
      if (reps != null) return { ok: false, message: 'load_duration does not track reps' }
      return { ok: true }
  }
}

// ============================================================
// 1/2/3/4/5 — startWorkout
// ============================================================

export interface StartWorkoutResult {
  bundle: WorkoutBundle
  resumed: boolean
}

type ExerciseSnapshot = { position: number; exercise_id: string; exercise_name: string; tracking_modality: TrackingModality; prescription: ExercisePrescriptionSnapshot }

/** Shared by both contexts (Part 4 — no startIndividualWorkout/
 *  startGymWorkout duplication): resolves exercise_id → catalog →
 *  tracking_modality for a list of prescriptions, never guessing. Returns
 *  the first unresolvable exercise_id as an error, exactly like Individual
 *  already did before Gym existed. */
function buildExerciseSnapshots(
  prescriptions: { exercise_id: string; name: string; sets: number; reps: string; rest_seconds: number; prescription: Omit<ExercisePrescriptionSnapshot, 'sets' | 'reps' | 'rest_seconds'> }[],
): { ok: true; snapshots: ExerciseSnapshot[] } | { ok: false; exerciseId: string } {
  const snapshots: ExerciseSnapshot[] = []
  for (let i = 0; i < prescriptions.length; i++) {
    const ex = prescriptions[i]
    const catalogEntry = getExerciseById(ex.exercise_id)
    if (!catalogEntry) return { ok: false, exerciseId: ex.exercise_id }
    snapshots.push({
      position: i + 1,
      exercise_id: ex.exercise_id,
      exercise_name: ex.name,
      tracking_modality: catalogEntry.tracking_modality,
      prescription: { sets: ex.sets, reps: ex.reps, rest_seconds: ex.rest_seconds, ...ex.prescription } as ExercisePrescriptionSnapshot,
    })
  }
  return { ok: true, snapshots }
}

export async function startWorkout(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
  dayLabel: string,
): Promise<WorkoutResult<StartWorkoutResult>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  // Part 5 — double-tap / resume: check BEFORE attempting to create, so the
  // common case never even reaches an insert.
  const existing = await fetchInProgressSession(supabase, profile.id)
  if (existing) {
    const bundle = await fetchBundle(supabase, existing)
    return { ok: true, data: { bundle, resumed: true } }
  }

  const { data: planRow } = await supabase
    .from('plans')
    .select('id, workout_plan, generated_at')
    .eq('member_id', profile.id)
    .eq('is_current', true)
    .maybeSingle()
  if (!planRow || !planRow.workout_plan) return err('NO_WORKOUT_PLAN', 'No current workout plan found')

  let sourceSplit: SourceSplit | null = null
  let snapshots: ExerciseSnapshot[]

  if (context === 'individual') {
    const parsedPlan = safeParseIndividualWorkoutPlan(planRow.workout_plan as string)
    if (!parsedPlan) return err('NO_WORKOUT_PLAN', 'Current plan is not in a startable format')

    const day = parsedPlan.days.find(d => d.day === dayLabel)
    if (!day) return err('INVALID_DAY', `"${dayLabel}" is not a day in your current plan`)

    // Split A/B is a deterministic function of time-since-activation (same
    // logic WorkoutBlockView already renders from) — never client-supplied.
    const block = getActiveBlock(planRow.generated_at as string)
    sourceSplit = block.block === 'A' ? 'split_a' : 'split_b'
    const prescriptions = day[sourceSplit]
    if (!prescriptions || prescriptions.length === 0) return err('INVALID_DAY', `No exercises prescribed for "${dayLabel}"`)

    const built = buildExerciseSnapshots(prescriptions.map(ex => ({
      exercise_id: ex.exercise_id, name: ex.name, sets: ex.sets, reps: ex.reps, rest_seconds: ex.rest_seconds,
      prescription: { effort: ex.effort, progression: ex.progression, intent: ex.intent },
    })))
    if (!built.ok) return err('INVALID_EXERCISE', `Exercise "${built.exerciseId}" is not in the exercise catalog`)
    snapshots = built.snapshots
  } else {
    // Gym — Phase 2E.1 requires format: 'gym_v1' for any NEW workout to
    // start. A legacy free-text plan (no format field, or a malformed one)
    // is a distinct, expected, non-error state — not a startable one, and
    // deliberately never fuzzy-matched or silently classified (Phase 2E
    // Part 6). The caller (UI) is expected to already know not to offer
    // Start Workout for a legacy plan (Part 6's "do not automatically
    // regenerate"), but this is the actual, authoritative guard.
    const parsedPlan = safeParseGymWorkoutPlan(planRow.workout_plan as string)
    if (!parsedPlan) return err('LEGACY_GYM_PLAN', 'Your workout plan needs to be updated before you can start tracking it.')

    const day = parsedPlan.days.find(d => d.day === dayLabel)
    if (!day) return err('INVALID_DAY', `"${dayLabel}" is not a day in your current plan`)
    if (!day.exercises || day.exercises.length === 0) return err('INVALID_DAY', `No exercises prescribed for "${dayLabel}"`)

    const built = buildExerciseSnapshots(day.exercises.map(ex => ({
      exercise_id: ex.exercise_id, name: ex.name, sets: ex.sets, reps: ex.reps, rest_seconds: ex.rest_seconds,
      prescription: { cue: ex.cue, muscle_group: ex.muscle_group },
    })))
    // Should be unreachable in practice — Phase 2E.1's generation-time
    // validation already guarantees every exercise_id in a gym_v1 plan
    // resolves against the catalog — but the same defense-in-depth applies
    // here as everywhere else in this file: never trust stored data merely
    // because it parsed.
    if (!built.ok) return err('INVALID_EXERCISE', `Exercise "${built.exerciseId}" is not in the exercise catalog`)
    snapshots = built.snapshots
  }

  const { data: created, error: createErr } = await supabase
    .from('workout_sessions')
    .insert({
      member_id: profile.id,
      gym_id: profile.gym_id,
      plan_id: planRow.id,
      // No plan_versions concept exists for either product's plan reads
      // today (only Gym staff edits create plan_versions rows, and that's a
      // different write path entirely) — nothing meaningful to snapshot
      // here yet.
      plan_version_id: null,
      audience: context,
      source_day_label: dayLabel,
      source_split: sourceSplit,
      status: 'in_progress',
    })
    .select('*')
    .single()

  if (createErr) {
    if (createErr.code === '23505') {
      // Raced with another request that won first (Part 5) — resume the
      // winner instead of erroring. Same idiom as checkins/start.
      const winner = await fetchInProgressSession(supabase, profile.id)
      if (winner) {
        const bundle = await fetchBundle(supabase, winner)
        return { ok: true, data: { bundle, resumed: true } }
      }
    }
    return err('DB_ERROR', 'Could not start workout')
  }

  const session = created as WorkoutSessionRow

  const { error: exercisesErr } = await supabase
    .from('workout_session_exercises')
    .insert(snapshots.map(s => ({ session_id: session.id, ...s })))
  if (exercisesErr) return err('DB_ERROR', 'Could not save workout prescription')

  const bundle = await fetchBundle(supabase, session)
  return { ok: true, data: { bundle, resumed: false } }
}

// ============================================================
// 6 — getActiveWorkout
// ============================================================

export async function getActiveWorkout(supabase: SupabaseClient, userId: string, context: WorkoutContext): Promise<WorkoutResult<WorkoutBundle | null>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const session = await fetchInProgressSession(supabase, profile.id)
  if (!session) return { ok: true, data: null }

  const bundle = await fetchBundle(supabase, session)
  return { ok: true, data: bundle }
}

// ============================================================
// 7 — logSet
// ============================================================

export interface LogSetInput extends SetDataInput {
  sessionExerciseId: string
  setNumber: number
  setType?: SetType
  completed?: boolean
  notes?: string | null
}

export async function logSet(supabase: SupabaseClient, userId: string, context: WorkoutContext, input: LogSetInput): Promise<WorkoutResult<WorkoutSetRow>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const found = await fetchExerciseAndSession(supabase, input.sessionExerciseId)
  if (!found || found.session.member_id !== profile.id) return err('EXERCISE_NOT_FOUND', 'Exercise not found')
  const { exercise, session } = found
  if (session.status !== 'in_progress') return err('SESSION_NOT_ACTIVE', 'This workout is no longer active')

  const validation = validateSetDataForModality(exercise.tracking_modality, input)
  if (!validation.ok) return err('INVALID_MODALITY_DATA', validation.message)

  // Idempotent upsert on the DB's own (session_exercise_id, set_number)
  // uniqueness (Part 7) — a retried/double-tapped log for the same set
  // converges on one row instead of erroring or duplicating.
  const { data, error } = await supabase
    .from('workout_sets')
    .upsert(
      {
        session_exercise_id: input.sessionExerciseId,
        set_number: input.setNumber,
        set_type: input.setType ?? 'working',
        actual_load: input.actualLoad ?? null,
        actual_reps: input.actualReps ?? null,
        actual_duration_seconds: input.actualDurationSeconds ?? null,
        completed: input.completed ?? true,
        notes: input.notes ?? null,
      },
      { onConflict: 'session_exercise_id,set_number' },
    )
    .select('*')
    .single()

  if (error || !data) return err('DB_ERROR', 'Could not log set')
  return { ok: true, data: data as WorkoutSetRow }
}

// ============================================================
// 8/9 — editSet / deleteSet
// ============================================================

export interface SetPatchInput {
  actualLoad?: number | null
  actualReps?: number | null
  actualDurationSeconds?: number | null
  setType?: SetType
  completed?: boolean
  notes?: string | null
}

export async function editSet(supabase: SupabaseClient, userId: string, context: WorkoutContext, setId: string, patch: SetPatchInput): Promise<WorkoutResult<WorkoutSetRow>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: setRow } = await supabase.from('workout_sets').select('*').eq('id', setId).maybeSingle()
  if (!setRow) return err('SET_NOT_FOUND', 'Set not found')
  const set = setRow as WorkoutSetRow

  const found = await fetchExerciseAndSession(supabase, set.session_exercise_id)
  if (!found) return err('NO_WORKOUT_FOUND', 'Parent workout could not be found')
  if (found.session.member_id !== profile.id) return err('SET_NOT_FOUND', 'Set not found')

  // Validate the FULL resulting state, not just the patched fields — editing
  // only actualLoad on a load_reps set must still see the untouched actualReps.
  const merged: SetDataInput = {
    actualLoad: 'actualLoad' in patch ? patch.actualLoad ?? null : set.actual_load,
    actualReps: 'actualReps' in patch ? patch.actualReps ?? null : set.actual_reps,
    actualDurationSeconds: 'actualDurationSeconds' in patch ? patch.actualDurationSeconds ?? null : set.actual_duration_seconds,
  }
  const validation = validateSetDataForModality(found.exercise.tracking_modality, merged)
  if (!validation.ok) return err('INVALID_MODALITY_DATA', validation.message)

  const update: Record<string, unknown> = {
    actual_load: merged.actualLoad,
    actual_reps: merged.actualReps,
    actual_duration_seconds: merged.actualDurationSeconds,
  }
  if (patch.setType !== undefined) update.set_type = patch.setType
  if (patch.completed !== undefined) update.completed = patch.completed
  if ('notes' in patch) update.notes = patch.notes ?? null

  const { data, error } = await supabase.from('workout_sets').update(update).eq('id', setId).select('*').single()
  if (error || !data) return err('DB_ERROR', 'Could not update set')
  return { ok: true, data: data as WorkoutSetRow }
}

export async function deleteSet(supabase: SupabaseClient, userId: string, context: WorkoutContext, setId: string): Promise<WorkoutResult<{ id: string }>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: setRow } = await supabase.from('workout_sets').select('*').eq('id', setId).maybeSingle()
  if (!setRow) return err('SET_NOT_FOUND', 'Set not found')
  const set = setRow as WorkoutSetRow

  const found = await fetchExerciseAndSession(supabase, set.session_exercise_id)
  if (!found || found.session.member_id !== profile.id) return err('SET_NOT_FOUND', 'Set not found')

  const { error } = await supabase.from('workout_sets').delete().eq('id', setId)
  if (error) return err('DB_ERROR', 'Could not delete set')
  return { ok: true, data: { id: setId } }
}

// ============================================================
// 10/11 — skipExercise / completeExercise
// ============================================================

export async function skipExercise(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
  sessionExerciseId: string,
  reason?: string | null,
): Promise<WorkoutResult<WorkoutSessionExerciseRow>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const found = await fetchExerciseAndSession(supabase, sessionExerciseId)
  if (!found || found.session.member_id !== profile.id) return err('EXERCISE_NOT_FOUND', 'Exercise not found')
  if (found.session.status !== 'in_progress') return err('SESSION_NOT_ACTIVE', 'This workout is no longer active')

  // Never deleted (Part 10) — the row (and the fact it was prescribed but
  // skipped) survives for Weekly Intelligence to read later.
  const { data, error } = await supabase
    .from('workout_session_exercises')
    .update({ status: 'skipped', skipped_reason: reason ?? null })
    .eq('id', sessionExerciseId)
    .select('*')
    .single()
  if (error || !data) return err('DB_ERROR', 'Could not skip exercise')
  return { ok: true, data: data as WorkoutSessionExerciseRow }
}

export async function completeExercise(supabase: SupabaseClient, userId: string, context: WorkoutContext, sessionExerciseId: string): Promise<WorkoutResult<WorkoutSessionExerciseRow>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const found = await fetchExerciseAndSession(supabase, sessionExerciseId)
  if (!found || found.session.member_id !== profile.id) return err('EXERCISE_NOT_FOUND', 'Exercise not found')
  if (found.session.status !== 'in_progress') return err('SESSION_NOT_ACTIVE', 'This workout is no longer active')

  // No requirement that every prescribed set exist first (Part 11) —
  // performance records reality, not the prescription.
  const { data, error } = await supabase
    .from('workout_session_exercises')
    .update({ status: 'completed' })
    .eq('id', sessionExerciseId)
    .select('*')
    .single()
  if (error || !data) return err('DB_ERROR', 'Could not complete exercise')
  return { ok: true, data: data as WorkoutSessionExerciseRow }
}

// ============================================================
// 12/13 — completeWorkout / abandonWorkout
// ============================================================

export interface FinishWorkoutResult {
  session: WorkoutSessionRow
  alreadyDone: boolean
}

export async function completeWorkout(supabase: SupabaseClient, userId: string, context: WorkoutContext, sessionId: string): Promise<WorkoutResult<FinishWorkoutResult>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: sessionRow } = await supabase.from('workout_sessions').select('*').eq('id', sessionId).maybeSingle()
  if (!sessionRow || (sessionRow as WorkoutSessionRow).member_id !== profile.id) return err('SESSION_NOT_FOUND', 'Workout not found')
  const session = sessionRow as WorkoutSessionRow

  if (session.status === 'completed') return { ok: true, data: { session, alreadyDone: true } }
  if (session.status === 'abandoned') return err('SESSION_NOT_ACTIVE', 'This workout was abandoned and cannot be completed')

  // Allowed even with skipped/incomplete exercises (Part 12) — no
  // cross-table gating. Never touches plans/billing/history — a single
  // column update on this one row.
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('workout_sessions')
    .update({ status: 'completed', completed_at: now, last_activity_at: now })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error || !data) return err('DB_ERROR', 'Could not complete workout')
  return { ok: true, data: { session: data as WorkoutSessionRow, alreadyDone: false } }
}

export async function abandonWorkout(supabase: SupabaseClient, userId: string, context: WorkoutContext, sessionId: string): Promise<WorkoutResult<FinishWorkoutResult>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: sessionRow } = await supabase.from('workout_sessions').select('*').eq('id', sessionId).maybeSingle()
  if (!sessionRow || (sessionRow as WorkoutSessionRow).member_id !== profile.id) return err('SESSION_NOT_FOUND', 'Workout not found')
  const session = sessionRow as WorkoutSessionRow

  if (session.status === 'abandoned') return { ok: true, data: { session, alreadyDone: true } }
  if (session.status === 'completed') return err('SESSION_NOT_ACTIVE', 'This workout was already completed and cannot be abandoned')

  // Never deletes the session or its sets (Part 13) — historical truth stays.
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('workout_sessions')
    .update({ status: 'abandoned', abandoned_at: now, last_activity_at: now })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error || !data) return err('DB_ERROR', 'Could not abandon workout')
  return { ok: true, data: { session: data as WorkoutSessionRow, alreadyDone: false } }
}

// ============================================================
// 15 — getWorkoutHistory
// ============================================================

export interface WorkoutHistoryItem {
  id: string
  source_day_label: string
  source_split: SourceSplit | null
  status: 'completed' | 'abandoned'
  started_at: string
  completed_at: string | null
  abandoned_at: string | null
  exerciseCount: number
  completedExerciseCount: number
}

const DEFAULT_HISTORY_LIMIT = 20

export async function getWorkoutHistory(supabase: SupabaseClient, userId: string, context: WorkoutContext, limit: number = DEFAULT_HISTORY_LIMIT): Promise<WorkoutResult<WorkoutHistoryItem[]>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: sessionRows } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('member_id', profile.id)
    .in('status', ['completed', 'abandoned'])
    .order('started_at', { ascending: false })
    .limit(limit)
  const sessions = (sessionRows ?? []) as WorkoutSessionRow[]
  if (sessions.length === 0) return { ok: true, data: [] }

  // Two queries total regardless of history size (Part 15's "keep it
  // efficient") — never N+1 per session.
  const sessionIds = sessions.map(s => s.id)
  const { data: exerciseRows } = await supabase
    .from('workout_session_exercises')
    .select('id, session_id, status')
    .in('session_id', sessionIds)
  const exercises = (exerciseRows ?? []) as { id: string; session_id: string; status: ExerciseStatus }[]

  const counts = new Map<string, { total: number; completed: number }>()
  for (const ex of exercises) {
    const c = counts.get(ex.session_id) ?? { total: 0, completed: 0 }
    c.total += 1
    if (ex.status === 'completed') c.completed += 1
    counts.set(ex.session_id, c)
  }

  return {
    ok: true,
    data: sessions.map(s => ({
      id: s.id,
      source_day_label: s.source_day_label,
      source_split: s.source_split,
      status: s.status as 'completed' | 'abandoned',
      started_at: s.started_at,
      completed_at: s.completed_at,
      abandoned_at: s.abandoned_at,
      exerciseCount: counts.get(s.id)?.total ?? 0,
      completedExerciseCount: counts.get(s.id)?.completed ?? 0,
    })),
  }
}

// ============================================================
// 16 — getWorkoutSession
// ============================================================

export async function getWorkoutSession(supabase: SupabaseClient, userId: string, context: WorkoutContext, sessionId: string): Promise<WorkoutResult<WorkoutBundle>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: sessionRow } = await supabase.from('workout_sessions').select('*').eq('id', sessionId).maybeSingle()
  if (!sessionRow || (sessionRow as WorkoutSessionRow).member_id !== profile.id) return err('SESSION_NOT_FOUND', 'Workout not found')

  const bundle = await fetchBundle(supabase, sessionRow as WorkoutSessionRow)
  return { ok: true, data: bundle }
}

// ============================================================
// Phase 2D — getPreviousPerformance. Not in the original Phase 2C list: the
// workout logger UI needs "Last: 75kg × 10" per set, and nothing in Phase 2C
// exposed it efficiently. This is the smallest clean read that does — two
// queries regardless of how much history exists, no new table, no schema
// change. For each requested exercise_id, finds that exercise's most recent
// COMPLETED prior session and returns its logged sets (keyed by exercise_id
// so the caller can look up set_number -> previous set directly).
// ============================================================

export async function getPreviousPerformance(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
  exerciseIds: string[],
): Promise<WorkoutResult<Record<string, WorkoutSetRow[]>>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const uniqueExerciseIds = Array.from(new Set(exerciseIds.filter(Boolean)))
  if (uniqueExerciseIds.length === 0) return { ok: true, data: {} }

  const { data: sessionRows } = await supabase
    .from('workout_sessions')
    .select('id, started_at')
    .eq('member_id', profile.id)
    .eq('status', 'completed')
  const sessions = (sessionRows ?? []) as { id: string; started_at: string }[]
  if (sessions.length === 0) return { ok: true, data: {} }
  const startedAtBySession = new Map(sessions.map(s => [s.id, s.started_at]))

  const { data: exerciseRows } = await supabase
    .from('workout_session_exercises')
    .select('id, session_id, exercise_id')
    .in('session_id', sessions.map(s => s.id))
    .in('exercise_id', uniqueExerciseIds)
  const candidates = (exerciseRows ?? []) as { id: string; session_id: string; exercise_id: string | null }[]

  // Most recent (by parent session's started_at) occurrence per exercise_id.
  const mostRecentByExercise = new Map<string, { sessionExerciseId: string; startedAt: string }>()
  for (const row of candidates) {
    if (!row.exercise_id) continue
    const startedAt = startedAtBySession.get(row.session_id)
    if (!startedAt) continue
    const existing = mostRecentByExercise.get(row.exercise_id)
    if (!existing || startedAt > existing.startedAt) {
      mostRecentByExercise.set(row.exercise_id, { sessionExerciseId: row.id, startedAt })
    }
  }
  if (mostRecentByExercise.size === 0) return { ok: true, data: {} }

  const chosenIds = Array.from(mostRecentByExercise.values()).map(v => v.sessionExerciseId)
  const { data: setRows } = await supabase
    .from('workout_sets')
    .select('*')
    .in('session_exercise_id', chosenIds)
    .order('set_number', { ascending: true })
  const setsByChosenId = new Map<string, WorkoutSetRow[]>()
  for (const s of (setRows ?? []) as WorkoutSetRow[]) {
    const list = setsByChosenId.get(s.session_exercise_id) ?? []
    list.push(s)
    setsByChosenId.set(s.session_exercise_id, list)
  }

  const result: Record<string, WorkoutSetRow[]> = {}
  mostRecentByExercise.forEach((info, exerciseId) => {
    result[exerciseId] = setsByChosenId.get(info.sessionExerciseId) ?? []
  })
  return { ok: true, data: result }
}

// ============================================================
// Phase 2F Part 8 — getExercisePerformanceHistory. Like
// getPreviousPerformance above, but returns the last N sessions containing
// an exercise (not just the single most recent) — the read a future
// exercise-history view and VYRA's training memory both need. Three flat
// queries, no embedded joins (same shape as getWorkoutHistory), never mixes
// profiles (Part 17). Includes abandoned sessions — a set logged before a
// session was abandoned is still real performance data (Part 7: workout
// history is the source of truth, never deleted).
// ============================================================

// How many of the member's own most-recent sessions are scanned before
// filtering down to ones containing the requested exercise (Part 12/18) —
// generous enough to cover several years of realistic training frequency
// (3-5x/week ≈ 150-250 sessions/year) as a single bounded, indexed query
// (idx_workout_sessions_member_started_at), regardless of true history length.
const EXERCISE_HISTORY_SESSION_SCAN_LIMIT = 300

export interface ExercisePerformanceSession {
  sessionId: string
  startedAt: string
  status: 'completed' | 'abandoned'
  exerciseName: string
  tracking_modality: TrackingModality
  sets: WorkoutSetRow[]
}

export async function getExercisePerformanceHistory(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
  exerciseId: string,
  limit: number = 10,
): Promise<WorkoutResult<ExercisePerformanceSession[]>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: sessionRows } = await supabase
    .from('workout_sessions')
    .select('id, started_at, status')
    .eq('member_id', profile.id)
    .in('status', ['completed', 'abandoned'])
    .order('started_at', { ascending: false })
    .limit(EXERCISE_HISTORY_SESSION_SCAN_LIMIT)
  const sessions = (sessionRows ?? []) as { id: string; started_at: string; status: 'completed' | 'abandoned' }[]
  if (sessions.length === 0) return { ok: true, data: [] }
  const sessionById = new Map(sessions.map(s => [s.id, s]))

  const { data: exerciseRows } = await supabase
    .from('workout_session_exercises')
    .select('id, session_id, exercise_name, tracking_modality')
    .eq('exercise_id', exerciseId)
    .in('session_id', sessions.map(s => s.id))
  const matches = (exerciseRows ?? []) as { id: string; session_id: string; exercise_name: string; tracking_modality: TrackingModality }[]
  if (matches.length === 0) return { ok: true, data: [] }

  // Most recent `limit` sessions containing this exercise, newest first.
  const ranked = matches
    .map(m => ({ ...m, startedAt: sessionById.get(m.session_id)!.started_at }))
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
    .slice(0, limit)

  const { data: setRows } = await supabase
    .from('workout_sets')
    .select('*')
    .in('session_exercise_id', ranked.map(r => r.id))
    .order('set_number', { ascending: true })
  const setsBySessionExercise = new Map<string, WorkoutSetRow[]>()
  for (const s of (setRows ?? []) as WorkoutSetRow[]) {
    const list = setsBySessionExercise.get(s.session_exercise_id) ?? []
    list.push(s)
    setsBySessionExercise.set(s.session_exercise_id, list)
  }

  return {
    ok: true,
    data: ranked.map(r => ({
      sessionId: r.session_id,
      startedAt: r.startedAt,
      status: sessionById.get(r.session_id)!.status,
      exerciseName: r.exercise_name,
      tracking_modality: r.tracking_modality,
      sets: setsBySessionExercise.get(r.id) ?? [],
    })),
  }
}

// ============================================================
// Phase 2F Part 9 — getTrainingSummary. Fetches a bounded window of recent
// sessions/exercises/sets (three flat queries, same shape as the reads
// above) and hands the raw rows to trainingSummary.ts's pure calculator —
// this function does no math itself, only I/O + resolution (Part 9: "do not
// use an LLM for calculations that can be deterministic," kept out of the
// prompt-building layer entirely).
// ============================================================

const TRAINING_SUMMARY_SESSION_SCAN_LIMIT = 60

export async function getTrainingSummary(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
  windowDays: number = 30,
): Promise<WorkoutResult<TrainingSummary>> {
  const profile = await resolveWorkoutMemberContext(supabase, userId, context)
  if (!profile) return err('UNAUTHORIZED', context === 'individual' ? 'No Individual profile found for this account' : 'No Gym member profile found for this account')

  const { data: sessionRows } = await supabase
    .from('workout_sessions')
    .select('id, started_at, status')
    .eq('member_id', profile.id)
    .in('status', ['completed', 'abandoned'])
    .order('started_at', { ascending: false })
    .limit(TRAINING_SUMMARY_SESSION_SCAN_LIMIT)
  const sessions = (sessionRows ?? []) as { id: string; started_at: string; status: 'completed' | 'abandoned' }[]
  if (sessions.length === 0) return { ok: true, data: calculateTrainingSummary([], [], [], windowDays) }

  const sessionIds = sessions.map(s => s.id)
  const { data: exerciseRows } = await supabase
    .from('workout_session_exercises')
    .select('id, session_id, exercise_id, exercise_name, tracking_modality, status')
    .in('session_id', sessionIds)
  const exercises = (exerciseRows ?? []) as {
    id: string; session_id: string; exercise_id: string | null
    exercise_name: string; tracking_modality: TrackingModality; status: ExerciseStatus
  }[]

  let sets: { session_exercise_id: string; actual_load: number | null; actual_reps: number | null; actual_duration_seconds: number | null }[] = []
  if (exercises.length > 0) {
    const { data: setRows } = await supabase
      .from('workout_sets')
      .select('session_exercise_id, actual_load, actual_reps, actual_duration_seconds')
      .in('session_exercise_id', exercises.map(e => e.id))
    sets = setRows ?? []
  }

  return { ok: true, data: calculateTrainingSummary(sessions, exercises, sets, windowDays) }
}
