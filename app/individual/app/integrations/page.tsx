import EmptyState from '@/components/individual-app/EmptyState'

// Integrations — "What else is feeding my data into Vytal?" (Phase 0.3,
// Section 4). No wearable/third-party connection infrastructure exists yet
// — an honest, educating empty state rather than a fake "Connect" button
// (Phase 2 Part 11: "do not fake integrations").
export default function IndividualIntegrationsPage() {
  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Integrations</h1>
      <p className="text-white/40 text-sm mb-8">Connect a wearable or third-party app to enrich your data.</p>
      <EmptyState
        title="No integrations connected"
        description="Connecting a wearable or app adds richer signal — it never gates Vytal's core value. Vytal Individual works completely on its own; integrations are optional and add depth, not requirements."
      />
    </div>
  )
}
