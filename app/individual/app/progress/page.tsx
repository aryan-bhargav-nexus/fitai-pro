import { createClient } from '@/lib/supabase/server'
import ProgressTab from '@/components/member/ProgressTab'
import EmptyState from '@/components/individual-app/EmptyState'
import type { InBodyReport } from '@/types'

// Progress — "Am I improving?" (Phase 0.3, Section 4). The full Progress
// experience (Achievements, Full History, goal trajectory) is Phase 2+ —
// Phase 1 surfaces the body-composition trend that already exists from BCA
// uploads via the existing audience-neutral ProgressTab renderer.
export default async function IndividualProgressPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase.from('profiles').select('id').eq('user_id', user!.id).eq('audience', 'individual').single()
  const { data: history } = profile
    ? await supabase.from('inbody_reports').select('*').eq('member_id', profile.id).order('created_at', { ascending: true })
    : { data: [] as InBodyReport[] }

  return (
    <div className="max-w-3xl" data-tour="progress-overview">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Progress</h1>
      <p className="text-white/40 text-sm mb-8">How far you&rsquo;ve come.</p>

      {history && history.length > 0 ? (
        <ProgressTab history={history as InBodyReport[]} />
      ) : (
        <EmptyState
          title="No progress yet"
          description="Trend needs more than one reading. Once you've uploaded a first body composition scan, this is where you'll watch it evolve over time."
          action={{ label: 'Go to onboarding', href: '/individual/onboarding' }}
        />
      )}
    </div>
  )
}
