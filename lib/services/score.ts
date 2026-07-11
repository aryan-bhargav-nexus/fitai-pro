import type { SupabaseClient } from '@supabase/supabase-js'

const SCORE_TTL_MS = 60 * 60 * 1000 // 1 hour

export interface VytalScoreBreakdown {
  total: number
  attendance: number
  progress: number
  nutrition: number
  workout: number
  checkins: number
}

export async function computeVytalScore(
  supabase: SupabaseClient,
  memberId: string,
): Promise<VytalScoreBreakdown> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  const [profileRes, inbodyAllRes, attendanceRes] = await Promise.all([
    supabase.from('profiles').select('days_available, plan_tier').eq('id', memberId).single(),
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
  ])

  const profile = profileRes.data
  const inbodyHistory = inbodyAllRes.data || []
  const recentCheckins = attendanceRes.data || []

  // Attendance score (25%): check-ins in 30 days vs. target
  const daysAvailable = (profile?.days_available as number) || 3
  const targetVisits = Math.min(daysAvailable * 4.3, 30) // max 4.3 weeks per month
  const attendanceScore = Math.min(100, Math.round((recentCheckins.length / targetVisits) * 100))

  // Check-in score (10%): same as attendance for now
  const checkinScore = attendanceScore

  // Progress score (20%): InBody score improvement or raw score
  let progressScore = 0
  if (inbodyHistory.length >= 2) {
    const first = (inbodyHistory[0] as { inbody_score: number | null }).inbody_score ?? 0
    const last = (inbodyHistory[inbodyHistory.length - 1] as { inbody_score: number | null }).inbody_score ?? 0
    if (first > 0) {
      const improvement = ((last - first) / first) * 100
      progressScore = Math.min(100, Math.max(0, 50 + improvement * 5))
    } else if (last > 0) {
      progressScore = Math.min(100, last)
    }
  } else if (inbodyHistory.length === 1) {
    const score = (inbodyHistory[0] as { inbody_score: number | null }).inbody_score ?? 0
    progressScore = Math.min(100, score)
  }

  // Workout score (30%): 50 baseline when plans exist, full adherence tracking coming later
  const workoutScore = 0

  // Nutrition score (15%): 50 baseline when plans exist, full adherence tracking coming later
  const nutritionScore = 0

  // Weighted total
  const total = Math.round(
    attendanceScore * 0.35 +
    progressScore * 0.30 +
    checkinScore * 0.10 +
    workoutScore * 0.15 +
    nutritionScore * 0.10,
  )

  return {
    total,
    attendance: attendanceScore,
    progress: Math.round(progressScore),
    nutrition: nutritionScore,
    workout: workoutScore,
    checkins: checkinScore,
  }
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

  return {
    total: (data as { total_score: number }).total_score,
    attendance: (data as { attendance_score: number }).attendance_score,
    progress: (data as { progress_score: number }).progress_score,
    nutrition: (data as { nutrition_score: number }).nutrition_score,
    workout: (data as { workout_score: number }).workout_score,
    checkins: (data as { checkin_score: number }).checkin_score,
  }
}

export async function refreshScoreCache(
  supabase: SupabaseClient,
  memberId: string,
): Promise<VytalScoreBreakdown> {
  const score = await computeVytalScore(supabase, memberId)
  await supabase.from('vytal_score_cache').upsert({
    member_id: memberId,
    total_score: score.total,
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
