import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

export default function Loading() {
  return (
    <div>
      <SkeletonText className="h-7 w-56 mb-2" />
      <SkeletonText className="h-4 w-72 mb-6" />
      <div className="space-y-4">
        <SkeletonCard context="gym" lines={2} />
        <SkeletonCard context="gym" lines={2} />
        <SkeletonCard context="gym" lines={2} />
      </div>
    </div>
  )
}
