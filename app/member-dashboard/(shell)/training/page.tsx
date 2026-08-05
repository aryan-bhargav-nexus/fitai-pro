import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { requireGymMemberProfile } from '@/lib/services/gymMemberAuth'
import { getActiveWorkout } from '@/lib/services/workout'
import { safeParseGymWorkoutPlan } from '@/lib/gym/planSchema'
import GymTrainingView from '@/components/member/GymTrainingView'
import WorkoutTab from '@/components/member/WorkoutTab'
import MedicalDisclaimer from '@/components/ui/MedicalDisclaimer'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import CoachTip from '@/components/ui/CoachTip'
import { Dna } from 'lucide-react'

// Phase 4B Part 6 — Gym Training, split out of the old single-tab dashboard
// into its own route. A validated gym_v1 plan renders the new card-based
// GymTrainingView; anything else (every pre-Phase-2E.1 legacy plan) keeps
// rendering through the original WorkoutTab exactly as before — same
// precedent as Individual's training page (individualPlan ? WorkoutBlockView
// : WorkoutTab fallback).
export default async function GymTrainingPage() {
  const supabase = createClient()
  const { user, profile } = await requireGymMemberProfile(supabase)

  const [plansRes, active] = await Promise.all([
    supabase.from('plans').select('*').eq('member_id', profile.id).eq('is_current', true).maybeSingle(),
    getActiveWorkout(supabase, user.id, 'gym'),
  ])

  const plans = plansRes.data
  const isFree = (profile as { plan_tier?: string } | null)?.plan_tier === 'free'
  const hasActiveWorkout = !!(active.ok && active.data)
  const activeWorkoutDayLabel = active.ok && active.data ? active.data.session.source_day_label : null
  const gymPlan = plans?.workout_plan ? safeParseGymWorkoutPlan(plans.workout_plan as string) : null

  if (!plans) {
    return (
      <Card context="gym" padding="lg" className="text-center">
        <Dna size={32} className="mx-auto mb-4 text-white/40" aria-hidden="true" />
        <h2 className="font-syne font-bold text-xl text-white mb-3">No plans yet</h2>
        <p className="text-white/40 mb-6">Complete your onboarding to generate your personalised plans.</p>
        <Link href="/onboard"><Button variant="primary" context="gym">Start Onboarding →</Button></Link>
      </Card>
    )
  }

  return (
    <>
      <MedicalDisclaimer className="mb-5" />
      {hasActiveWorkout && (
        <div className="mb-5">
          <CoachTip context="gym" title="Coach moment">
            You&apos;re mid-session — VYRA can explain any exercise, suggest a swap, or tell you why today&apos;s work fits your plan.
          </CoachTip>
        </div>
      )}
      {gymPlan ? (
        <GymTrainingView plan={gymPlan} isFree={isFree} hasActiveWorkout={hasActiveWorkout} activeWorkoutDayLabel={activeWorkoutDayLabel} />
      ) : (
        <WorkoutTab
          workoutPlan={plans.workout_plan}
          isFree={isFree}
          hasActiveWorkout={hasActiveWorkout}
          activeWorkoutDayLabel={activeWorkoutDayLabel}
          workoutTrackingEnabled={false}
        />
      )}
    </>
  )
}
