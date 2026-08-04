import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

// Vytal OS §23 — content-shaped skeleton for the Member Workspace route,
// matching the existing per-route loading.tsx discipline.
export default function Loading() {
  return (
    <div className="min-h-screen px-4 md:px-6 py-8" aria-busy="true">
      <div className="max-w-7xl mx-auto space-y-6">
        <SkeletonText className="w-48 h-8" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map(i => <SkeletonCard key={i} className="h-20" />)}
        </div>
        <SkeletonCard className="h-64" />
      </div>
    </div>
  )
}
