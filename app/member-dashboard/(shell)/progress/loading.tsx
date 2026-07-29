import { SkeletonCard } from '@/components/ui/Skeleton'

export default function Loading() {
  return (
    <div className="space-y-4">
      <SkeletonCard context="gym" lines={2} />
      <div className="grid grid-cols-2 gap-4">
        <SkeletonCard context="gym" lines={2} />
        <SkeletonCard context="gym" lines={2} />
      </div>
      <SkeletonCard context="gym" lines={3} />
    </div>
  )
}
