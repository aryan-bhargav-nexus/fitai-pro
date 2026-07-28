import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

// New this phase — Progress previously had no loading.tsx at all, so a
// navigation into it showed nothing until the segment's own
// auth.getUser() + profile + full BCA-history query resolved. Shaped like
// the real page (4-metric trend grid + a report-history block).
export default function Loading() {
  return (
    <div className="max-w-3xl">
      <SkeletonText className="h-7 w-40 mb-2" />
      <SkeletonText className="h-4 w-52 mb-8" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <SkeletonCard lines={1} />
        <SkeletonCard lines={1} />
        <SkeletonCard lines={1} />
        <SkeletonCard lines={1} />
      </div>
      <SkeletonCard lines={4} />
    </div>
  )
}
