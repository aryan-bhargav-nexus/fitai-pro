import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getWorkoutSession } from '@/lib/services/workout'
import WorkoutHistoryDetail from '@/components/workout/WorkoutHistoryDetail'

export default async function IndividualWorkoutHistoryDetailPage({ params }: { params: { sessionId: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const result = await getWorkoutSession(supabase, user!.id, 'individual', params.sessionId)
  // SESSION_NOT_FOUND covers both a genuinely missing id and one that
  // belongs to someone else — getWorkoutSession never distinguishes the two
  // to the caller (Part 3/17: existence of another member's row is never
  // confirmed).
  if (!result.ok) notFound()

  return (
    <div className="max-w-3xl">
      <Link href="/individual/app/training/history" className="text-sm text-white/50 hover:text-white transition-colors">← History</Link>
      <div className="mt-3">
        <WorkoutHistoryDetail bundle={result.data} context="individual" />
      </div>
    </div>
  )
}
