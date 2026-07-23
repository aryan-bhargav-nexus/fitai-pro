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

  // Phase 1B: profile + full BCA history in ONE round trip instead of two
  // sequential queries. No cap — full history is what this page has always
  // shown. Embedded ordering proven per-parent (not global) in Phase 1A;
  // a profile with zero reports still returns with `inbody_reports: []`
  // (proven — this is a plain embed, no `!inner`), so the empty state below
  // is unchanged.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, inbody_reports(*)')
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .order('created_at', { referencedTable: 'inbody_reports', ascending: true })
    .single()

  const history = profile?.inbody_reports ?? ([] as InBodyReport[])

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
