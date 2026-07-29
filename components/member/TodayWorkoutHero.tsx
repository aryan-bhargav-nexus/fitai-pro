import Link from 'next/link'
import Card from '@/components/ui/Card'
import Chip from '@/components/ui/Chip'
import ResumeWorkoutBanner from '@/components/workout/ResumeWorkoutBanner'
import StartDayWorkoutButton from '@/components/workout/StartDayWorkoutButton'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

interface TodayWorkoutHeroProps {
  context: ThemeContext
  trainingHref: string
  /** An in-progress session always outranks everything else here — Resume
   *  must never require navigating into Training first (Part 3). */
  hasActiveWorkout?: boolean
  activeWorkoutDayLabel?: string | null
  /** The day this member should do next (Part 3's "up next", never a
   *  fabricated "today is leg day" schedule — see lib/workout/nextDay.ts). */
  nextDay?: { day: string; focus?: string; exerciseCount?: number } | null
  /** False for a legacy/unparsed plan that can't safely start a tracked
   *  session yet (Part 6) — the hero still points somewhere useful instead
   *  of silently disappearing. */
  trackingEnabled: boolean
  hasPlan: boolean
}

// Phase 4B Part 3 — the Home hero, shared shape for Gym and Individual
// (Part 4/37: one MemberHomeCard-style primitive, not GymHero +
// IndividualHero). Composes the existing, already-shared
// ResumeWorkoutBanner / StartDayWorkoutButton rather than re-implementing
// resume/start (Part 38: no new workout-service behavior).
export default function TodayWorkoutHero({ context, trainingHref, hasActiveWorkout, activeWorkoutDayLabel, nextDay, trackingEnabled, hasPlan }: TodayWorkoutHeroProps) {
  const tokens = resolveTokens(context)

  if (hasActiveWorkout && activeWorkoutDayLabel) {
    return <ResumeWorkoutBanner dayLabel={activeWorkoutDayLabel} context={context} />
  }

  if (!hasPlan) return null

  if (trackingEnabled && nextDay) {
    return (
      <Card context={context} padding="lg" style={{ background: `${tokens.accent}0F`, borderColor: `${tokens.accent}55` }}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: tokens.accent }}>Up next</span>
          {typeof nextDay.exerciseCount === 'number' && (
            <Chip tone="default" context={context}>{nextDay.exerciseCount} exercise{nextDay.exerciseCount === 1 ? '' : 's'}</Chip>
          )}
        </div>
        <h2 className="font-syne font-black text-xl text-white mb-1">{nextDay.day}</h2>
        {nextDay.focus && <p className="text-white/50 text-sm mb-5">{nextDay.focus}</p>}
        <StartDayWorkoutButton dayLabel={nextDay.day} context={context} />
      </Card>
    )
  }

  return (
    <Card context={context} padding="lg" variant="interactive">
      <Link href={trainingHref} className="block">
        <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: tokens.textMuted }}>Training</span>
        <h2 className="font-syne font-black text-lg text-white mt-1 mb-1">View your training plan</h2>
        <p className="text-white/40 text-sm">
          {trackingEnabled ? 'See what to train and why.' : 'Update your plan to enable workout tracking, timers and resume.'}
        </p>
      </Link>
    </Card>
  )
}
