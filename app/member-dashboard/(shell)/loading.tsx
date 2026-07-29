import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

export default function Loading() {
  return (
    <div className="space-y-6">
      <div>
        <SkeletonText className="h-8 w-64 mb-2" />
        <SkeletonText className="h-4 w-48" />
      </div>
      <SkeletonCard context="gym" lines={3} />
      <div className="grid sm:grid-cols-2 gap-4">
        <SkeletonCard context="gym" lines={2} />
        <SkeletonCard context="gym" lines={2} />
      </div>
    </div>
  )
}
