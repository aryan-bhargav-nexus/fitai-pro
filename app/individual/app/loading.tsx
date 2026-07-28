import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

// Suspense boundary for the /individual/app segment specifically (the Home
// page inside IndividualShell). The shell's sidebar/nav persists around
// this — only the content slot needs a placeholder — so no min-h-screen
// here (that's IndividualShell's job, not this segment's). Measured
// baseline: this segment's server chain (middleware + layout auth/profile
// resolution) runs ~1-1.9s with nothing rendered until now.
//
// Phase 4A Step 8 — shaped like the real page (greeting + VYRA trigger +
// training/nutrition card grid) instead of a centered spinner blanking the
// whole content area, so the layout is visible immediately.
export default function Loading() {
  return (
    <div className="max-w-3xl">
      <SkeletonText className="h-7 w-56 mb-2" />
      <SkeletonText className="h-4 w-40 mb-6" />
      <SkeletonText className="h-14 rounded-2xl mb-6" />
      <div className="grid sm:grid-cols-2 gap-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
    </div>
  )
}
