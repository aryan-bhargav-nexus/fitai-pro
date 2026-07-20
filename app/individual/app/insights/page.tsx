import EmptyState from '@/components/individual-app/EmptyState'

// Insights — "Why am I improving (or not), and what's ahead?" (Phase 0.3,
// Section 4). Insights (Phase 0.2) synthesizes Intelligence and Prediction
// output into explainable narrative — none of which exists yet (Phase 2–4).
// Deliberately an honest empty state rather than any fabricated narrative,
// per Phase 0.1's explainability principle: nothing ships here that can't
// point to real evidence behind it.
export default function IndividualInsightsPage() {
  return (
    <div className="max-w-3xl" data-tour="insights-overview">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Insights</h1>
      <p className="text-white/40 text-sm mb-8">Why things are changing, and what&rsquo;s ahead.</p>

      <EmptyState
        title="Insights are still learning about you"
        description="This is where Vytal will explain, in plain language, why your plan changes and what your trends mean — once there's enough history to explain honestly. Nothing here is guessed; every insight will be traceable to real evidence."
      />
    </div>
  )
}
