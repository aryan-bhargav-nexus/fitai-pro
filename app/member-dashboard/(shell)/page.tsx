import { createClient, createServiceClient } from '@/lib/supabase/server'
import { requireGymMemberProfile } from '@/lib/services/gymMemberAuth'
import { getAttendanceStats } from '@/lib/services/attendance'
import { getOrComputeScore } from '@/lib/services/score'
import { getActiveWorkout, getWorkoutHistory } from '@/lib/services/workout'
import { safeParseGymWorkoutPlan, safeParseGymNutritionPlan } from '@/lib/gym/planSchema'
import { resolveNextDay } from '@/lib/workout/nextDay'
import GymHomeClient from '@/components/member/GymHomeClient'

// Phase 4B Part 3 — Gym Home, rebuilt around "what should I do today?"
// instead of the old flat dashboard's card-soup Home tab. Data fetching
// mirrors the original app/member-dashboard/page.tsx exactly (same tables,
// same service-role split for attendance/score) — only what's DONE with the
// data changes.
export default async function GymHomePage() {
  const supabase = createClient()
  const { user, profile } = await requireGymMemberProfile(supabase)
  const serviceClient = createServiceClient()
  const profileId = profile.id

  const [inbodyRes, plansRes, historyRes, attendanceStats, score, active, recentSessions] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('plans').select('*').eq('member_id', profileId).eq('is_current', true).maybeSingle(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: true }),
    getAttendanceStats(serviceClient, profileId).catch(() => ({ totalCheckins: 0, checkinDates: [] as string[] })),
    getOrComputeScore(serviceClient, profileId).catch(() => null),
    getActiveWorkout(supabase, user.id, 'gym'),
    getWorkoutHistory(supabase, user.id, 'gym', 3),
  ])

  const plans = plansRes.data
  const isFree = (profile as { plan_tier?: string } | null)?.plan_tier === 'free'
  const hasActiveWorkout = !!(active.ok && active.data)
  const activeWorkoutDayLabel = active.ok && active.data ? active.data.session.source_day_label : null
  const gymPlan = plans?.workout_plan ? safeParseGymWorkoutPlan(plans.workout_plan as string) : null
  const nutritionPlan = plans?.nutrition_plan ? safeParseGymNutritionPlan(plans.nutrition_plan as string) : null

  const recentItems = recentSessions.ok ? recentSessions.data : []
  const lastSession = recentItems[0] ?? null
  const nextDay = gymPlan ? resolveNextDay(gymPlan.days, lastSession) : null

  return (
    <GymHomeClient
      firstName={profile.name || ''}
      hasPlan={!!plans}
      inbody={inbodyRes.data}
      inbodyHistoryCount={historyRes.data?.length ?? 0}
      isFree={isFree}
      hasActiveWorkout={hasActiveWorkout}
      activeWorkoutDayLabel={activeWorkoutDayLabel}
      trackingEnabled={!!gymPlan}
      nextDay={nextDay ? { day: nextDay.day, focus: nextDay.focus, exerciseCount: nextDay.exercises.length } : null}
      nutrition={nutritionPlan ? { calories: nutritionPlan.daily_calories ?? null, proteinG: nutritionPlan.protein_g ?? null, carbsG: nutritionPlan.carbs_g ?? null, fatsG: nutritionPlan.fats_g ?? null } : null}
      attendanceCount={attendanceStats.totalCheckins}
      score={score}
      recentSessions={recentItems}
    />
  )
}
