import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getWorkoutHistory } from '@/lib/services/workout'
import WorkoutHistoryList from '@/components/workout/WorkoutHistoryList'

const HISTORY_LIST_LIMIT = 30

// Phase 2F Part 5 — Workout History, placed inside the existing Training
// experience (linked from app/individual/app/training/page.tsx) rather than
// as a new top-level shell nav item.
export default async function IndividualWorkoutHistoryPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const result = await getWorkoutHistory(supabase, user!.id, 'individual', HISTORY_LIST_LIMIT)

  return (
    <div className="max-w-3xl">
      <Link href="/individual/app/training" className="text-sm text-white/50 hover:text-white transition-colors">← Training</Link>
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mt-3 mb-1">Workout History</h1>
      <p className="text-white/40 text-sm mb-8">Every workout you&rsquo;ve logged, completed or not.</p>

      {result.ok ? (
        <WorkoutHistoryList items={result.data} context="individual" detailBasePath="/individual/app/training/history" />
      ) : (
        <div className="rounded-2xl p-6" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
          <p className="text-white/60 text-sm">Couldn&rsquo;t load your workout history. Please try again.</p>
        </div>
      )}
    </div>
  )
}
