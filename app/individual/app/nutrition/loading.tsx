import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

// This segment does its own auth.getUser() + profile query + current-plan
// query before rendering — a separate stall from /individual/app's, and
// not covered by that route's loading.tsx (sibling segment, own boundary).
//
// Phase 4A Step 8 — shaped like the real page (macro-target banner + a
// stack of meal cards) instead of a centered spinner.
export default function Loading() {
  return (
    <div className="max-w-3xl">
      <SkeletonText className="h-20 rounded-2xl mb-4" />
      <div className="space-y-3">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
    </div>
  )
}
