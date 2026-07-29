import { SkeletonCard } from '@/components/ui/Skeleton'

export default function Loading() {
  return (
    <div className="space-y-4">
      <SkeletonCard context="gym" lines={3} />
      <SkeletonCard context="gym" lines={2} />
      <SkeletonCard context="gym" lines={2} />
    </div>
  )
}
