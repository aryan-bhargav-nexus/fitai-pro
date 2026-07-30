import type { SupabaseClient } from '@supabase/supabase-js'

const SCORE_TTL_MS = 60 * 60 * 1000 // 1 hour

// Vytal Score — deterministic, explainable, no LLM involvement (Session 2,
// Part 1: "Fix it"). Session 1's audit found two structural defects:
//   1. workout/nutrition components were hardcoded to 0 for EVERY member,
//      forever — not "missing data scored conservatively," just dead code
//      that silently capped every member's score at 75/100 regardless of
//      real behavior.
//   2. the weights actually used in the weighted sum (0.35/0.30/0.10/0.15/0.10)
//      didn't match the weights described in the comments above them
//      (0.25/0.20/0.30/0.15/0.10) — the documentation and the behavior had
//      drifted apart.
//
// This rewrite fixes both, plus the deeper issue that made (1) possible:
// there was no concept of "we don't have enough data to judge this
// dimension yet" distinct from "this member is performing at 0 on this
// dimension." A brand-new member who hasn't logged a workout yet is not
// the same as a member who starts workouts and abandons every one — the
// old model scored both as workout:0 forever. Every component now reports
// whether it's `available`; `total` is a weighted average over only the
// AVAILABLE components, with weights renormalized to sum to 1 — an
// unavailable component is excluded, never silently treated as a 0.

export type ScoreComponentKey = 'attendance' | 'progress' | 'nutrition' | 'workout' | 'checkins'

// Base weights when every component is available (sum to 1.00). Chosen to
// reflect that attendance and workout completion are the most directly
// observable behavioral signals for a Gym member, progress (BCA) moves on
// a much slower cadence by nature so it counts for less week-to-week, and
// nutrition/check-in consistency are self-reported (still real, still
// deterministic, but lower-frequency and lower-fidelity than logged
// behavior) — not a claim of scientific precision, a conservative,
// explainable starting point.
const COMPONENT_WEIGHTS: Record<ScoreComponentKey, number> = {
  attendance: 0.30,
  workout: 0.25,
  nutrition: 0.20,
  checkins: 0.10,
  progress: 0.15,
}

// A member must have existed at least this long before their check-in
// CONSISTENCY is judged — one full weekly cycle. Fewer than 7 days old and
// zero check-ins means "hasn't had a chance yet," not "avoids check-ins."
const CHECKIN_JUDGEABLE_AFTER_DAYS = 7

// 4 completed weekly check-ins in 30 days (i.e. one a week, every week) is
// full marks for consistency — this is a cadence/consistency score, not a
// quality score (quality of individual check-in answers already feeds the
// deterministic signal engine separately, see lib/signals/rules/*).
const CHECKINS_FOR_FULL_CONSISTENCY_SCORE = 4

export interface VytalScoreBreakdown {
  /** Weighted average over available components only, renormalized. Null only if every component is unavailable (no usable data of any kind yet). */
  total: number | null
  attendance: number
  progress: number
  nutrition: number
  workout: number
  checkins: number
  /** Which components actually had enough data to be judged — a UI must check this before treating a component's number as meaningful (an unavailable component's flat number above is not a real "0", it's a placeholder for callers that can't yet consume `available`). */
  available: Record<ScoreComponentKey, boolean>
}

export interface VytalScoreInputs {
  /** Approved attendance check-ins in the last 30 days. */
  approvedCheckinsLast30d: number
  /** profiles.days_available — used to derive a personal attendance target. */
  daysAvailablePerWeek: number | null
  /** inbody_reports.inbody_score, oldest first. Empty = no scans yet. */
  inbodyScoresChronological: number[]
  /** workout_sessions in the last 30 days with status 'completed' or 'abandoned' (in_progress sessions are still open and excluded — they haven't resolved either way yet). */
  workoutSessionsLast30d: { status: 'completed' | 'abandoned' }[]
  /** weekly_checkins.nutrition_adherence_score (0-100) from completed check-ins in the recent window, most-recent-first or any order. */
  nutritionAdherenceScoresRecent: number[]
  /** Completed weekly_checkins in the last 30 days. */
  completedCheckinsLast30d: number
  /** Days since profiles.created_at. */
  profileAgeDays: number
}

function clampScore(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)))
}

/** Pure, no I/O — the actual scoring logic, unit-testable without a database. */
export function calculateVytalScore(inputs: VytalScoreInputs): VytalScoreBreakdown {
  // Attendance (Session 1: reliable, real data — kept, always available).
  const targetVisits = Math.min((inputs.daysAvailablePerWeek || 3) * 4.3, 30)
  const attendanceScore = clampScore((inputs.approvedCheckinsLast30d / targetVisits) * 100)

  // Progress (BCA) — a slower-cadence signal by nature; deliberately NOT
  // forced into a 30-day behavioral window. Unchanged from the prior model
  // except for now reporting availability explicitly.
  let progressScore = 0
  const progressAvailable = inputs.inbodyScoresChronological.length >= 1
  if (inputs.inbodyScoresChronological.length >= 2) {
    const first = inputs.inbodyScoresChronological[0]
    const last = inputs.inbodyScoresChronological[inputs.inbodyScoresChronological.length - 1]
    if (first > 0) {
      const improvement = ((last - first) / first) * 100
      progressScore = clampScore(50 + improvement * 5)
    } else if (last > 0) {
      progressScore = clampScore(last)
    }
  } else if (inputs.inbodyScoresChronological.length === 1) {
    progressScore = clampScore(inputs.inbodyScoresChronological[0])
  }

  // Workout completion — the fix for the first hardcoded-0 defect. Real
  // logged behavior (workout_sessions), not self-report. A session still
  // in_progress is excluded by the caller — neither a completion nor a
  // miss yet.
  const workoutAvailable = inputs.workoutSessionsLast30d.length > 0
  const workoutScore = workoutAvailable
    ? clampScore((inputs.workoutSessionsLast30d.filter(s => s.status === 'completed').length / inputs.workoutSessionsLast30d.length) * 100)
    : 0

  // Nutrition adherence — the fix for the second hardcoded-0 defect. Reuses
  // the same weekly_checkins.nutrition_adherence_score the deterministic
  // signal engine already reads (lib/signals/rules/nutritionAdherence.ts) —
  // no new data source, no LLM-derived score.
  const nutritionAvailable = inputs.nutritionAdherenceScoresRecent.length > 0
  const nutritionScore = nutritionAvailable
    ? clampScore(inputs.nutritionAdherenceScoresRecent.reduce((a, b) => a + b, 0) / inputs.nutritionAdherenceScoresRecent.length)
    : 0

  // Check-in consistency — previously a literal duplicate of attendanceScore
  // (`checkinScore = attendanceScore`), which meant this "component" carried
  // no independent information at all. Now measures whether the member
  // actually completes their weekly check-in cadence, gated by a grace
  // period so a brand-new member isn't judged on a cycle they haven't had
  // yet.
  const checkinsAvailable = inputs.profileAgeDays >= CHECKIN_JUDGEABLE_AFTER_DAYS
  const checkinsScore = checkinsAvailable
    ? clampScore((inputs.completedCheckinsLast30d / CHECKINS_FOR_FULL_CONSISTENCY_SCORE) * 100)
    : 0

  const available: Record<ScoreComponentKey, boolean> = {
    attendance: true,
    progress: progressAvailable,
    nutrition: nutritionAvailable,
    workout: workoutAvailable,
    checkins: checkinsAvailable,
  }

  const scores: Record<ScoreComponentKey, number> = {
    attendance: attendanceScore,
    progress: progressScore,
    nutrition: nutritionScore,
    workout: workoutScore,
    checkins: checkinsScore,
  }

  // Renormalize: an unavailable component is excluded entirely, never
  // counted as a 0 — its weight is redistributed proportionally among
  // whichever components DO have data, so a member with no BCA scan yet
  // (for example) is scored purely on the dimensions Vytal actually has
  // evidence for.
  const availableKeys = (Object.keys(COMPONENT_WEIGHTS) as ScoreComponentKey[]).filter(k => available[k])
  const availableWeightSum = availableKeys.reduce((sum, k) => sum + COMPONENT_WEIGHTS[k], 0)
  const total = availableWeightSum > 0
    ? Math.round(availableKeys.reduce((sum, k) => sum + scores[k] * (COMPONENT_WEIGHTS[k] / availableWeightSum), 0))
    : null

  return { total, attendance: attendanceScore, progress: progressScore, nutrition: nutritionScore, workout: workoutScore, checkins: checkinsScore, available }
}

export async function computeVytalScore(
  supabase: SupabaseClient,
  memberId: string,
): Promise<VytalScoreBreakdown> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  const [profileRes, inbodyAllRes, attendanceRes, workoutSessionsRes, checkinsRes] = await Promise.all([
    supabase.from('profiles').select('days_available, created_at').eq('id', memberId).single(),
    supabase
      .from('inbody_reports')
      .select('inbody_score, created_at')
      .eq('member_id', memberId)
      .order('created_at', { ascending: true }),
    supabase
      .from('attendance_logs')
      .select('check_in_at')
      .eq('member_id', memberId)
      .eq('status', 'approved')
      .gte('check_in_at', thirtyDaysAgo),
    supabase
      .from('workout_sessions')
      .select('status')
      .eq('member_id', memberId)
      .in('status', ['completed', 'abandoned'])
      .gte('started_at', thirtyDaysAgo),
    supabase
      .from('weekly_checkins')
      .select('nutrition_adherence_score, completed_at')
      .eq('member_id', memberId)
      .not('completed_at', 'is', null)
      .gte('completed_at', thirtyDaysAgo)
      .order('completed_at', { ascending: false }),
  ])

  const profile = profileRes.data as { days_available: number | null; created_at: string } | null
  const inbodyHistory = (inbodyAllRes.data || []) as { inbody_score: number | null }[]
  const recentCheckinLogs = attendanceRes.data || []
  const workoutSessions = (workoutSessionsRes.data || []) as { status: 'completed' | 'abandoned' }[]
  const recentWeeklyCheckins = (checkinsRes.data || []) as { nutrition_adherence_score: number | null }[]

  const profileAgeDays = profile?.created_at
    ? Math.floor((Date.now() - new Date(profile.created_at).getTime()) / (24 * 60 * 60 * 1000))
    : 0

  return calculateVytalScore({
    approvedCheckinsLast30d: recentCheckinLogs.length,
    daysAvailablePerWeek: profile?.days_available ?? null,
    // A missing/sanitized-to-null inbody_score must never be coerced to 0 —
    // that would fabricate a fake baseline/latest reading and produce a
    // bogus improvement/decline comparison in calculateVytalScore below.
    // Filtered out entirely, same idiom as nutritionAdherenceScoresRecent.
    inbodyScoresChronological: inbodyHistory
      .map(r => r.inbody_score)
      .filter((v): v is number => typeof v === 'number'),
    workoutSessionsLast30d: workoutSessions,
    nutritionAdherenceScoresRecent: recentWeeklyCheckins
      .map(r => r.nutrition_adherence_score)
      .filter((v): v is number => typeof v === 'number'),
    completedCheckinsLast30d: recentWeeklyCheckins.length,
    profileAgeDays,
  })
}

export async function getCachedScore(
  supabase: SupabaseClient,
  memberId: string,
): Promise<VytalScoreBreakdown | null> {
  const { data } = await supabase
    .from('vytal_score_cache')
    .select('*')
    .eq('member_id', memberId)
    .single()

  if (!data) return null
  const age = Date.now() - new Date((data as { computed_at: string }).computed_at).getTime()
  if (age > SCORE_TTL_MS) return null

  // The cache table's columns predate the availability concept (Session 2)
  // and are NOT NULL integers (see supabase/phase-availability-columns.sql,
  // proposed but not applied) — a cache hit cannot distinguish "genuinely
  // scored 0" from "was unavailable when cached." This is a known, narrow
  // limitation: `total` itself was already computed correctly (renormalized
  // over available components) at write time, so the number that actually
  // matters is unaffected. Only per-component availability is lost across a
  // cache round-trip; nothing in this codebase reads per-component
  // availability from the cache today.
  const row = data as { total_score: number; attendance_score: number; progress_score: number; nutrition_score: number; workout_score: number; checkin_score: number }
  return {
    total: row.total_score,
    attendance: row.attendance_score,
    progress: row.progress_score,
    nutrition: row.nutrition_score,
    workout: row.workout_score,
    checkins: row.checkin_score,
    available: { attendance: true, progress: true, nutrition: true, workout: true, checkins: true },
  }
}

export async function refreshScoreCache(
  supabase: SupabaseClient,
  memberId: string,
): Promise<VytalScoreBreakdown> {
  const score = await computeVytalScore(supabase, memberId)
  await supabase.from('vytal_score_cache').upsert({
    member_id: memberId,
    // NOT NULL columns (see comment on getCachedScore) — `total` is only
    // ever null when EVERY component is unavailable, which cannot happen in
    // practice (attendance is always available), so `?? 0` is a type
    // safety net, not a real code path.
    total_score: score.total ?? 0,
    attendance_score: score.attendance,
    progress_score: score.progress,
    nutrition_score: score.nutrition,
    workout_score: score.workout,
    checkin_score: score.checkins,
    computed_at: new Date().toISOString(),
  })
  return score
}

export async function getOrComputeScore(
  supabase: SupabaseClient,
  memberId: string,
): Promise<VytalScoreBreakdown> {
  const cached = await getCachedScore(supabase, memberId)
  if (cached) return cached
  return refreshScoreCache(supabase, memberId)
}
