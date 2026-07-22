import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Next's App Router Suspense boundary for this segment: without it, a slow
// client-side navigation here (e.g. from /accept-policies, which stays on
// its own "Saving..." button state until the destination is ready) leaves
// the PREVIOUS page frozen on screen with no feedback for however long this
// route takes to resolve — indistinguishable from a hang. This shows
// immediately instead.
export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: INDIVIDUAL_COLORS.bg }}>
      <LoadingSpinner size={40} />
    </div>
  )
}
