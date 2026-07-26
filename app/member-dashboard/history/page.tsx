import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getWorkoutHistory } from '@/lib/services/workout'
import WorkoutHistoryList from '@/components/workout/WorkoutHistoryList'

const HISTORY_LIST_LIMIT = 30

// Phase 2F Part 5 — the Gym member equivalent of
// app/individual/app/training/history/page.tsx, same shared
// WorkoutHistoryList component. member-dashboard has no shared layout
// (single flat page — see app/member-dashboard/page.tsx), so this route
// provides its own minimal top bar, same precedent as
// app/member-dashboard/workout/page.tsx.
export default async function GymMemberWorkoutHistoryPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const result = await getWorkoutHistory(supabase, user.id, 'gym', HISTORY_LIST_LIMIT)

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <header className="sticky top-0 z-30 px-4 md:px-6 py-4" style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-2xl mx-auto">
          <Link href="/member-dashboard" className="text-sm text-white/50 hover:text-white transition-colors">← Dashboard</Link>
        </div>
      </header>
      <main className="px-4 md:px-6 py-6">
        <div className="max-w-2xl mx-auto">
          <h1 className="font-syne font-black text-2xl text-white mb-1">Workout History</h1>
          <p className="text-white/40 text-sm mb-6">Every workout you&rsquo;ve logged, completed or not.</p>

          {result.ok ? (
            <WorkoutHistoryList items={result.data} context="gym" detailBasePath="/member-dashboard/history" />
          ) : (
            <div className="rounded-2xl p-6" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
              <p className="text-white/60 text-sm">Couldn&rsquo;t load your workout history. Please try again.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
