import { SkeletonText, SkeletonCard } from '@/components/ui/Skeleton'

// No layout.tsx wraps this route, so this is a full-page placeholder for
// the auth + profile + parallelized inbody/plan/attendance/score reads
// that currently run before anything renders.
//
// Phase 4A Step 8 — Gym member's equivalent of the Individual Home skeleton:
// shaped like the real dashboard (header + greeting + stat/card row)
// instead of a centered spinner blanking the whole screen.
export default function Loading() {
  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="sticky top-0 z-40 px-4 md:px-6 py-4" style={{ borderBottom: '1px solid #1a1a1a' }}>
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <SkeletonText className="h-7 w-20" />
          <SkeletonText className="h-8 w-24 rounded-xl" />
        </div>
      </div>
      <main className="max-w-5xl mx-auto px-4 md:px-6 py-8">
        <SkeletonText className="h-8 w-64 mb-2" />
        <SkeletonText className="h-4 w-48 mb-8" />
        <SkeletonText className="h-12 rounded-2xl mb-6" />
        <div className="grid sm:grid-cols-2 gap-4">
          <SkeletonCard context="gym" lines={2} />
          <SkeletonCard context="gym" lines={2} />
        </div>
      </main>
    </div>
  )
}
