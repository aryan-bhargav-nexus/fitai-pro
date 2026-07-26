import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveWorkout, getPreviousPerformance } from '@/lib/services/workout'
import WorkoutLoggerScreen from '@/components/workout/WorkoutLoggerScreen'

// The focused active-workout logger (Phase 2D, Part 3). Reuses the
// Individual app shell (app/individual/app/layout.tsx already wraps this
// route) rather than a standalone layout. Server-fetches both the active
// session and previous-performance in one request so the logger renders
// fully formed on first paint — no client-side loading flash for data that
// server components can already provide.
export default async function WorkoutPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/individual/login')

  const active = await getActiveWorkout(supabase, user.id, 'individual')
  // No active workout to resume (finished, abandoned, or never started) —
  // nothing for this screen to show. Training is the correct landing spot.
  if (!active.ok || !active.data) redirect('/individual/app/training')

  const exerciseIds = active.data.exercises.map(e => e.exercise_id).filter((id): id is string => !!id)
  const previousResult = await getPreviousPerformance(supabase, user.id, 'individual', exerciseIds)
  const previousPerformance = previousResult.ok ? previousResult.data : {}

  return <WorkoutLoggerScreen context="individual" initialBundle={active.data} previousPerformance={previousPerformance} />
}
