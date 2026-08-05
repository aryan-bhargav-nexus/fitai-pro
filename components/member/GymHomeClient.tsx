'use client'

import Link from 'next/link'
import { Dna } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import CoachTip from '@/components/ui/CoachTip'
import VyraOrb from '@/components/individual-app/VyraOrb'
import TodayWorkoutHero from './TodayWorkoutHero'
import NutritionSnapshotCard from './NutritionSnapshotCard'
import RequestCheckin from './RequestCheckin'
import WeeklyCheckin from './WeeklyCheckin'
import { useAIChat } from './AIChatProvider'
import { resolveTokens } from '@/lib/design/memberTokens'
import type { InBodyReport } from '@/types'
import type { WorkoutHistoryItem } from '@/lib/services/workout'
import type { VytalScoreBreakdown } from '@/lib/services/score'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

interface GymHomeClientProps {
  firstName: string
  hasPlan: boolean
  inbody: InBodyReport | null
  inbodyHistoryCount: number
  isFree: boolean
  hasActiveWorkout: boolean
  activeWorkoutDayLabel: string | null
  trackingEnabled: boolean
  nextDay: { day: string; focus?: string; exerciseCount?: number } | null
  nutrition: { calories: number | null; proteinG: number | null; carbsG: number | null; fatsG: number | null } | null
  attendanceCount: number
  score: VytalScoreBreakdown | null
  recentSessions: WorkoutHistoryItem[]
}

// Phase 4B Part 3 — Gym Home, redesigned around "what should I do today?"
// instead of the old flat tab-state dashboard's card-soup layout. Hierarchy:
// greeting → today's workout (hero) → nutrition snapshot → progress signal
// → VYRA → secondary (check-in / recent activity / weekly check-in).
export default function GymHomeClient({
  firstName, hasPlan, inbody, inbodyHistoryCount, isFree, hasActiveWorkout, activeWorkoutDayLabel,
  trackingEnabled, nextDay, nutrition, attendanceCount, score, recentSessions,
}: GymHomeClientProps) {
  const tokens = resolveTokens('gym')
  const name = firstName.split(' ')[0] || 'there'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-syne font-black text-3xl md:text-4xl text-white mb-1">{getGreeting()}, {name}</h1>
        <p className="text-white/40 text-sm">
          {hasActiveWorkout ? 'Pick up right where you left off.' : hasPlan ? "Here's what's on for today." : 'Complete your onboarding to get your plans.'}
        </p>
      </div>

      {!hasPlan ? (
        <Card context="gym" padding="lg" className="text-center">
          <Dna size={32} className="mx-auto mb-4 text-white/40" aria-hidden="true" />
          <h2 className="font-syne font-bold text-xl text-white mb-3">No plans yet</h2>
          <p className="text-white/40 mb-6">Complete your onboarding to generate your personalised plans.</p>
          <Link href="/onboard"><Button variant="primary" context="gym">Start Onboarding →</Button></Link>
        </Card>
      ) : (
        <>
          {isFree && (
            <Card context="gym" style={{ background: `${tokens.accent}14`, borderColor: `${tokens.accent}4D` }} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-white font-semibold">You&apos;re on the free preview</div>
                <div className="text-white/50 text-sm">A 3-day taster. Subscribe to unlock your full weekly plan, nutrition, assessment &amp; monthly re-scans.</div>
              </div>
              <Link href="/upgrade" className="shrink-0"><Button variant="primary" context="gym">Subscribe →</Button></Link>
            </Card>
          )}

          <TodayWorkoutHero
            context="gym"
            trainingHref="/member-dashboard/training"
            hasActiveWorkout={hasActiveWorkout}
            activeWorkoutDayLabel={activeWorkoutDayLabel}
            nextDay={nextDay}
            trackingEnabled={trackingEnabled}
            hasPlan={hasPlan}
          />

          <RecoveryAlert hasActiveWorkout={hasActiveWorkout} trackingEnabled={trackingEnabled} recentSessions={recentSessions} />

          {!isFree && nutrition && (
            <NutritionSnapshotCard
              context="gym"
              href="/member-dashboard/nutrition"
              calories={nutrition.calories}
              proteinG={nutrition.proteinG}
              carbsG={nutrition.carbsG}
              fatsG={nutrition.fatsG}
              hasPlan
            />
          )}

          <ProgressSignalRow score={score} attendanceCount={attendanceCount} inbody={inbody} inbodyHistoryCount={inbodyHistoryCount} />

          <VyraHomeCard nextDayLabel={nextDay?.day ?? null} hasNutrition={!!nutrition} />

          <RequestCheckin />

          {recentSessions.length > 0 && <RecentActivityCard sessions={recentSessions} />}

          <WeeklyCheckin />
        </>
      )}
    </div>
  )
}

function ProgressSignalRow({ score, attendanceCount, inbody, inbodyHistoryCount }: { score: VytalScoreBreakdown | null; attendanceCount: number; inbody: InBodyReport | null; inbodyHistoryCount: number }) {
  const tokens = resolveTokens('gym')
  const stats: { label: string; value: string }[] = []
  if (score?.total != null) stats.push({ label: 'Vytal Score', value: String(score.total) })
  stats.push({ label: 'Check-ins this month', value: String(attendanceCount) })
  if (inbody?.inbody_score != null) stats.push({ label: 'BCA Score', value: String(inbody.inbody_score) })

  if (stats.length === 0) return null

  return (
    <Link href="/member-dashboard/progress" className="block">
      <Card context="gym" variant="interactive">
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-6">
            {stats.map(s => (
              <div key={s.label}>
                <div className="font-mono font-black text-xl" style={{ color: tokens.accent }}>{s.value}</div>
                <div className="text-white/40 text-[11px]">{s.label}</div>
              </div>
            ))}
          </div>
          <span className="text-white/25 text-xs shrink-0">Progress →</span>
        </div>
        {inbodyHistoryCount < 2 && (
          <p className="text-white/25 text-[11px] mt-3">Add another BCA scan to start seeing trends.</p>
        )}
      </Card>
    </Link>
  )
}

function VyraHomeCard({ nextDayLabel, hasNutrition }: { nextDayLabel: string | null; hasNutrition: boolean }) {
  const { openChat } = useAIChat()
  const tokens = resolveTokens('gym')

  return (
    <Card context="gym" padding="lg" style={{ background: `${tokens.accent}14`, borderColor: `${tokens.accent}55` }}>
      <div className="flex items-center gap-4 mb-4">
        <VyraOrb state="idle" size={36} context="gym" />
        <div>
          <div className="text-white font-semibold text-sm">Ask VYRA</div>
          <div className="text-white/40 text-xs mt-0.5">Your plan, your history, your questions — nothing invented.</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {nextDayLabel && (
          <button
            type="button"
            onClick={() => openChat(`Tell me about my ${nextDayLabel} workout — what should I focus on?`)}
            className="text-xs px-3 py-2 rounded-full font-medium min-h-[36px]"
            style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: 'white' }}
          >
            Ask about today&apos;s workout
          </button>
        )}
        {hasNutrition && (
          <button
            type="button"
            onClick={() => openChat("What should I eat today based on my nutrition plan?")}
            className="text-xs px-3 py-2 rounded-full font-medium min-h-[36px]"
            style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: 'white' }}
          >
            Ask about today&apos;s nutrition
          </button>
        )}
        <button
          type="button"
          onClick={() => openChat()}
          className="text-xs px-3 py-2 rounded-full font-medium min-h-[36px]"
          style={{ background: 'transparent', border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
        >
          Something else
        </button>
      </div>
    </Card>
  )
}

// Vytal V2 — Recovery Alert: a contextual VYRA card derived entirely from
// the same recentSessions data RecentActivityCard already renders (no new
// fetch). Fires only when there's a plan to train against, no session is
// currently in progress, and the last completed session was 4+ days ago —
// a real gap, not an invented one.
function RecoveryAlert({ hasActiveWorkout, trackingEnabled, recentSessions }: { hasActiveWorkout: boolean; trackingEnabled: boolean; recentSessions: WorkoutHistoryItem[] }) {
  if (hasActiveWorkout || !trackingEnabled || recentSessions.length === 0) return null
  const last = recentSessions[0]
  const days = Math.floor((Date.now() - new Date(last.started_at).getTime()) / 86_400_000)
  if (days < 4) return null

  return (
    <CoachTip context="gym" title="Recovery alert">
      It&apos;s been {days} days since your last logged workout. A short session today keeps the plan&apos;s momentum going.
    </CoachTip>
  )
}

function RecentActivityCard({ sessions }: { sessions: WorkoutHistoryItem[] }) {
  const tokens = resolveTokens('gym')
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-white/50 text-xs font-semibold uppercase tracking-wider">Recent activity</h3>
        <Link href="/member-dashboard/history" className="text-xs font-medium" style={{ color: tokens.accent }}>View all</Link>
      </div>
      <Card context="gym" padding="none">
        {sessions.map((s, i) => (
          <Link
            key={s.id}
            href={`/member-dashboard/history/${s.id}`}
            className="flex items-center justify-between px-4 py-3 text-sm"
            style={{ borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}
          >
            <div>
              <div className="text-white/80">{s.source_day_label}</div>
              <div className="text-white/30 text-xs mt-0.5">
                {new Date(s.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {s.completedExerciseCount}/{s.exerciseCount} exercises
              </div>
            </div>
            <span
              className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full shrink-0"
              style={{ background: s.status === 'completed' ? 'rgb(var(--color-success) / 0.15)' : 'rgb(var(--color-warning) / 0.15)', color: s.status === 'completed' ? tokens.accentSecondary : tokens.warning }}
            >
              {s.status}
            </span>
          </Link>
        ))}
      </Card>
    </div>
  )
}
