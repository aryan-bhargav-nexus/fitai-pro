import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getWorkoutSession } from '@/lib/services/workout'
import WorkoutHistoryDetail from '@/components/workout/WorkoutHistoryDetail'

export default async function GymMemberWorkoutHistoryDetailPage({ params }: { params: { sessionId: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const result = await getWorkoutSession(supabase, user.id, 'gym', params.sessionId)
  if (!result.ok) notFound()

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <header className="sticky top-0 z-30 px-4 md:px-6 py-4" style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-2xl mx-auto">
          <Link href="/member-dashboard/history" className="text-sm text-white/50 hover:text-white transition-colors">← History</Link>
        </div>
      </header>
      <main className="px-4 md:px-6 py-6">
        <div className="max-w-2xl mx-auto">
          <WorkoutHistoryDetail bundle={result.data} context="gym" />
        </div>
      </main>
    </div>
  )
}
