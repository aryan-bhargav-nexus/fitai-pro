import LoadingSpinner from '@/components/ui/LoadingSpinner'

// This segment does its own auth.getUser() + profile query + current-plan
// query + a conditional VYRA-edits query before rendering — a separate
// stall from /individual/app's, and not covered by that route's loading.tsx
// (sibling segment, own boundary).
export default function Loading() {
  return (
    <div className="flex items-center justify-center py-24">
      <LoadingSpinner size={36} />
    </div>
  )
}
