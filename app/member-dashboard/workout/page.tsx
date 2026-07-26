import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getActiveWorkout, getPreviousPerformance } from '@/lib/services/workout'
import WorkoutLoggerScreen from '@/components/workout/WorkoutLoggerScreen'
import AIChatProvider from '@/components/member/AIChatProvider'

// Phase 2E — the Gym member equivalent of app/individual/app/training/
// workout/page.tsx, reusing the exact same shared logger (Part 2/12: a
// clean Gym-member route, not the Individual route forced onto Gym
// members, but rendering the SAME WorkoutLoggerScreen component). Unlike
// the Individual route, there is no shared /member-dashboard layout to
// inherit a shell from (member-dashboard is a single flat page — see
// app/member-dashboard/page.tsx), so this route provides its own minimal
// top bar rather than leaving the member with no way back.
export default async function GymMemberWorkoutPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const active = await getActiveWorkout(supabase, user.id, 'gym')
  // No active workout to resume (finished, abandoned, or never started) —
  // nothing for this screen to show. The member dashboard is the correct
  // landing spot (same "no active session" behavior as Individual's route).
  if (!active.ok || !active.data) redirect('/member-dashboard')

  const exerciseIds = active.data.exercises.map(e => e.exercise_id).filter((id): id is string => !!id)
  const previousResult = await getPreviousPerformance(supabase, user.id, 'gym', exerciseIds)
  const previousPerformance = previousResult.ok ? previousResult.data : {}

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <header className="sticky top-0 z-30 px-4 md:px-6 py-4" style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-2xl mx-auto">
          <Link href="/member-dashboard" className="text-sm text-white/50 hover:text-white transition-colors">← Dashboard</Link>
        </div>
      </header>
      {/* Phase 2F — this route previously had no AI Trainer entry point at
          all (member-dashboard's <AIChat/> only lives on the main dashboard
          page). AIChatProvider mounts a floating trigger here for the first
          time, and lets ExerciseCard's per-exercise trigger open the same
          widget with structured active-exercise context (Part 3/14). */}
      <AIChatProvider memberId={user.id}>
        <main className="px-4 md:px-6 py-6">
          <WorkoutLoggerScreen context="gym" initialBundle={active.data} previousPerformance={previousPerformance} />
        </main>
      </AIChatProvider>
    </div>
  )
}
