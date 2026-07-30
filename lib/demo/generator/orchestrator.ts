import { randomUUID, randomBytes } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { rebuildMemberState } from '@/lib/services/memberState'
import { rebuildMemberSignals } from '@/lib/services/signals'
import { rebuildMemberMemories } from '@/lib/services/memberMemory'
import { refreshScoreCache } from '@/lib/services/score'
import { createPlanVersion } from '@/lib/services/plans'
import { checkinRow, attendanceRow, daysAgoIso } from '@/lib/demo/intelligenceScenarios'
import { randInt, memberRng } from './rng'
import { generateMemberSpec, memberSpecFromProfile, type PopulationConfig, type MemberCategory, type MemberSpec } from './populationModel'
import { generateBcaSeries } from './bcaGenerator'
import { generateAttendanceDays } from './attendanceGenerator'
import { generateCheckinSeries } from './checkinGenerator'
import { generateWorkoutSessions, type GymPlanDay } from './workoutGenerator'
import { generateMemberPlan } from './planGenerator'

// Vytal — Developer Demo Gym Generator: orchestrator. Ties every pure
// generator above together and — same architectural rule
// lib/demo/intelligenceScenarios.ts's header comment states explicitly —
// writes ONLY authoritative source rows (profiles, inbody_reports, plans,
// weekly_checkins, attendance_logs, workout_sessions/exercises/sets), then
// runs the REAL derived-state pipeline (rebuildMemberState ->
// rebuildMemberSignals -> rebuildMemberMemories -> refreshScoreCache) over
// what was just written. No member_signals/member_memories/
// vytal_score_cache row is ever constructed directly here.

type SB = SupabaseClient

export interface GenerateOptions extends PopulationConfig {
  gymId: string
  useAI: boolean
  /** 1-5 (brief: "1–5 scans/member"). Actual count per member is randomized
   *  within [1, scansPerMemberMax] (or forced to 1 for 'new' members). */
  scansPerMemberMax: number
}

export interface MemberGenerationResult {
  index: number
  email: string
  name: string
  category: MemberCategory
  ok: boolean
  error?: string
}

const CHUNK_SIZE = 500

async function chunkedInsert(supabase: SB, table: string, rows: Record<string, unknown>[]): Promise<string | null> {
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + CHUNK_SIZE))
    if (error) return error.message
  }
  return null
}

async function ensureDemoUser(supabase: SB, email: string, name: string): Promise<{ userId: string; profileId: string; created: boolean }> {
  const { data: existing } = await supabase.from('profiles').select('id, user_id').eq('email', email).maybeSingle()
  if (existing?.user_id) {
    return { userId: existing.user_id, profileId: existing.id, created: false }
  }

  // A unique, never-reused password per synthetic member — this tool
  // populates data for QA/demo purposes, not interactive login-as-member
  // testing, so there's no value in a shared/predictable password (unlike
  // seed-demo's fixed persona accounts, which ARE meant to be logged into).
  const password = randomBytes(24).toString('hex')
  const { data: created, error } = await supabase.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { name, role: 'member', source: 'demo-generator' },
  })
  if (error || !created.user) throw new Error(`Could not create auth user for ${email}: ${error?.message ?? 'unknown error'}`)

  const { data: prof } = await supabase.from('profiles').select('id').eq('user_id', created.user.id).eq('is_primary', true).single()
  if (!prof) throw new Error(`Profile row not found after creating ${email}`)
  return { userId: created.user.id, profileId: prof.id, created: true }
}

interface HistoryOptions { historyDays: 30 | 60 | 90; useAI: boolean; scansPerMemberMax: number; gymId: string }

/**
 * Writes every derived history row (BCA/plan/attendance/checkins/workouts)
 * for one already-identified member, then runs the real rebuild pipeline.
 * Shared by fresh generation (generateOneMember) and reset-member (which
 * calls this again after wiping a member's prior derived rows) — the two
 * paths must stay identical, not grow two slightly-different copies of the
 * same write sequence.
 */
async function writeMemberHistory(supabase: SB, profileId: string, spec: MemberSpec, rngSeedKey: string, options: HistoryOptions): Promise<void> {
  const bcaRng = memberRng(`${rngSeedKey}:bca`, spec.index)
  const attendanceRng = memberRng(`${rngSeedKey}:attendance`, spec.index)
  const checkinRng = memberRng(`${rngSeedKey}:checkin`, spec.index)
  const workoutRng = memberRng(`${rngSeedKey}:workout`, spec.index)
  const planRng = memberRng(`${rngSeedKey}:plan`, spec.index)

  // ---- BCA (1-5 scans, correlated + trending) ----
  const { count: existingBca } = await supabase.from('inbody_reports').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  if (!existingBca) {
    const scanCount = randInt(bcaRng, 1, Math.max(1, options.scansPerMemberMax))
    const scans = generateBcaSeries(spec, scanCount, options.historyDays, bcaRng)
    const err = await chunkedInsert(supabase, 'inbody_reports', scans.map(scan => ({
      member_id: profileId,
      image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA',
      weight_kg: scan.weight_kg, smm_kg: scan.smm_kg, body_fat_percentage: scan.body_fat_percentage,
      bmi: scan.bmi, bmr_kcal: scan.bmr_kcal, visceral_fat: scan.visceral_fat, inbody_score: scan.inbody_score,
      created_at: daysAgoIso(scan.daysAgo),
    })))
    if (err) throw new Error(`inbody_reports insert failed: ${err}`)
  }

  // ---- Plan (real AI pipeline, or catalog-based fallback) ----
  let planId: string | null = null
  let workoutPlanDays: GymPlanDay[] = []
  const { data: existingPlan } = await supabase.from('plans').select('id, workout_plan').eq('member_id', profileId).eq('is_current', true).maybeSingle()
  if (existingPlan) {
    planId = existingPlan.id
    try { workoutPlanDays = JSON.parse(existingPlan.workout_plan)?.days ?? [] } catch { workoutPlanDays = [] }
  } else {
    const plan = await generateMemberPlan(spec, options.useAI)
    workoutPlanDays = plan.workoutPlanDays
    const generatedDaysAgo = Math.max(1, Math.min(spec.membershipStartDaysAgo, options.historyDays) - randInt(planRng, 0, 3))
    const { data: inserted, error: planErr } = await supabase.from('plans').insert({
      member_id: profileId,
      trainer_assessment: plan.assessment,
      workout_plan: plan.workoutPlanJson,
      nutrition_plan: plan.nutritionJson,
      generated_at: daysAgoIso(generatedDaysAgo),
      is_current: true,
    }).select('id').single()
    if (planErr || !inserted) throw new Error(`plans insert failed: ${planErr?.message}`)
    const insertedPlanId: string = inserted.id
    planId = insertedPlanId
    await createPlanVersion(supabase, insertedPlanId, profileId, { trainer_assessment: plan.assessment, workout_plan: plan.workoutPlanJson, nutrition_plan: plan.nutritionJson }, 'ai_generation', null, 'Developer Demo Gym Generator')
  }

  // ---- Attendance ----
  const { count: existingAttendance } = await supabase.from('attendance_logs').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  const attendanceDaysAgo = generateAttendanceDays(spec, options.historyDays, attendanceRng)
  if (!existingAttendance && attendanceDaysAgo.length > 0) {
    const err = await chunkedInsert(supabase, 'attendance_logs', attendanceDaysAgo.map(d => attendanceRow(profileId, options.gymId, d)))
    if (err) throw new Error(`attendance_logs insert failed: ${err}`)
  }

  // ---- Weekly check-ins ----
  const { count: existingCheckins } = await supabase.from('weekly_checkins').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  if (!existingCheckins) {
    const checkins = generateCheckinSeries(spec, options.historyDays, checkinRng)
    if (checkins.length > 0) {
      const err = await chunkedInsert(supabase, 'weekly_checkins', checkins.map(c => checkinRow(profileId, options.gymId, c.daysAgo, c.raw)))
      if (err) throw new Error(`weekly_checkins insert failed: ${err}`)
    }
  }

  // ---- Workout sessions (completed/abandoned, progressive overload) ----
  const { count: existingSessions } = await supabase.from('workout_sessions').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  if (!existingSessions && workoutPlanDays.length > 0 && attendanceDaysAgo.length > 0) {
    const sessions = generateWorkoutSessions(spec, workoutPlanDays, attendanceDaysAgo, workoutRng)
    const sessionRows: Record<string, unknown>[] = []
    const exerciseRows: Record<string, unknown>[] = []
    const setRows: Record<string, unknown>[] = []

    for (const session of sessions) {
      const sessionId = randomUUID()
      const startedAt = new Date(Date.now() - session.daysAgo * 24 * 60 * 60 * 1000)
      const finishedAt = new Date(startedAt.getTime() + session.durationMinutes * 60 * 1000)
      sessionRows.push({
        id: sessionId, member_id: profileId, gym_id: options.gymId, plan_id: planId, plan_version_id: null,
        audience: 'gym', source_day_label: session.dayLabel, source_split: null, status: session.status,
        started_at: startedAt.toISOString(),
        completed_at: session.status === 'completed' ? finishedAt.toISOString() : null,
        abandoned_at: session.status === 'abandoned' ? finishedAt.toISOString() : null,
        last_activity_at: finishedAt.toISOString(),
      })
      for (const ex of session.exercises) {
        const exerciseId = randomUUID()
        exerciseRows.push({
          id: exerciseId, session_id: sessionId, position: ex.position, exercise_id: ex.exercise_id,
          exercise_name: ex.exercise_name, tracking_modality: ex.tracking_modality, prescription: ex.prescription,
          status: ex.status, skipped_reason: ex.status === 'skipped' ? 'Session ended early' : null,
        })
        for (const set of ex.sets) {
          setRows.push({
            session_exercise_id: exerciseId, set_number: set.set_number, set_type: set.set_type,
            actual_load: set.actual_load, actual_reps: set.actual_reps, actual_duration_seconds: set.actual_duration_seconds,
            completed: set.completed, logged_at: finishedAt.toISOString(),
          })
        }
      }
    }

    const sessionsErr = await chunkedInsert(supabase, 'workout_sessions', sessionRows)
    if (sessionsErr) throw new Error(`workout_sessions insert failed: ${sessionsErr}`)
    const exercisesErr = await chunkedInsert(supabase, 'workout_session_exercises', exerciseRows)
    if (exercisesErr) throw new Error(`workout_session_exercises insert failed: ${exercisesErr}`)
    if (setRows.length > 0) {
      const setsErr = await chunkedInsert(supabase, 'workout_sets', setRows)
      if (setsErr) throw new Error(`workout_sets insert failed: ${setsErr}`)
    }
  }

  // ---- Real derived-state / intelligence / score pipeline ----
  await rebuildMemberState(supabase, profileId)
  await rebuildMemberSignals(supabase, profileId)
  await rebuildMemberMemories(supabase, profileId)
  await refreshScoreCache(supabase, profileId)
}

async function generateOneMember(supabase: SB, seed: string, index: number, options: GenerateOptions): Promise<MemberGenerationResult> {
  const spec = generateMemberSpec(seed, index, options)

  try {
    const user = await ensureDemoUser(supabase, spec.email, spec.name)

    const { error: profileErr } = await supabase.from('profiles').update({
      role: 'member',
      name: spec.name,
      gym_id: options.gymId,
      audience: 'gym',
      age: spec.age,
      gender: spec.gender,
      primary_goal: spec.goal,
      training_experience: spec.experience,
      days_available: spec.daysAvailable,
      dietary_preference: spec.dietaryPreference,
      injury_history: spec.injuryHistory,
      medical_considerations: spec.medicalConsiderations,
      available_equipment: spec.availableEquipment,
      allergens: spec.allergens,
      height_cm: spec.heightCm,
      weight_kg: spec.weightKg,
      onboarding_complete: true,
      is_demo: true,
    }).eq('id', user.profileId)
    if (profileErr) throw new Error(`profile update failed: ${profileErr.message}`)

    await writeMemberHistory(supabase, user.profileId, spec, seed, options)

    return { index, email: spec.email, name: spec.name, category: spec.category, ok: true }
  } catch (err) {
    return { index, email: spec.email, name: spec.name, category: spec.category, ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export interface BatchResult {
  results: MemberGenerationResult[]
  succeeded: number
  failed: number
}

/** Generates members [startIndex, startIndex+count) sequentially — NOT
 *  concurrently across members. This is a deliberate, conservative choice
 *  (see the brief's "avoid Gemini rate-limit spikes"): when useAI is on,
 *  concurrent members would mean concurrent bursts of Gemini calls with no
 *  shared throttle between them. The client is expected to call this
 *  endpoint in batches of ~10-20 (per the brief's batching strategy) rather
 *  than requesting all 500 at once — this function itself has no upper
 *  bound on `count`, the API route enforces the per-call cap. */
export async function generateMemberBatch(supabase: SB, seed: string, startIndex: number, count: number, options: GenerateOptions): Promise<BatchResult> {
  const results: MemberGenerationResult[] = []
  for (let i = startIndex; i < startIndex + count; i++) {
    results.push(await generateOneMember(supabase, seed, i, options))
  }
  return {
    results,
    succeeded: results.filter(r => r.ok).length,
    failed: results.filter(r => !r.ok).length,
  }
}

const DERIVED_TABLES_TO_CLEAR = [
  'inbody_reports', 'plans', 'weekly_checkins', 'attendance_logs', 'workout_sessions',
] as const

/**
 * Reset Member — wipes one demo member's derived history (BCA/plans/
 * check-ins/attendance/workouts; workout_session_exercises/sets cascade
 * with their parent workout_sessions row) and regenerates it under a
 * (possibly new) category, keeping their identity/profile fields as-is.
 * Only ever operates on a profile already flagged is_demo = true — checked
 * by the caller (the API route), not re-checked here.
 */
export async function resetMemberHistory(supabase: SB, profileId: string, gymId: string, category: MemberCategory, historyDays: 30 | 60 | 90, useAI: boolean): Promise<{ ok: boolean; error?: string }> {
  const { data: profile, error: profileErr } = await supabase
    .from('profiles')
    .select('email, name, gender, age, height_cm, weight_kg, primary_goal, training_experience, days_available, dietary_preference, allergens, injury_history, medical_considerations, available_equipment')
    .eq('id', profileId)
    .single()
  if (profileErr || !profile) return { ok: false, error: 'Member not found' }

  for (const table of DERIVED_TABLES_TO_CLEAR) {
    const { error } = await supabase.from(table).delete().eq('member_id', profileId)
    if (error) return { ok: false, error: `Could not clear ${table}: ${error.message}` }
  }

  const spec = memberSpecFromProfile(profileId, profile, category, historyDays)

  try {
    await writeMemberHistory(supabase, profileId, spec, `reset:${profileId}`, { historyDays, useAI, scansPerMemberMax: 3, gymId })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
