import LoadingSpinner from '@/components/ui/LoadingSpinner'

// Suspense boundary for the /individual/app segment specifically (the Home
// page inside IndividualShell). The shell's sidebar/nav persists around
// this — only the content slot needs a placeholder — so no min-h-screen
// here (that's IndividualShell's job, not this segment's). Measured
// baseline: this segment's server chain (middleware + layout auth/profile
// resolution) runs ~1-1.9s with nothing rendered until now; this makes
// that wait read as "loading," not frozen.
export default function Loading() {
  return (
    <div className="flex items-center justify-center py-24">
      <LoadingSpinner size={36} />
    </div>
  )
}
