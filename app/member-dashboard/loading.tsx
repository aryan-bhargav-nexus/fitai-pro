import LoadingSpinner from '@/components/ui/LoadingSpinner'

// No layout.tsx wraps this route, so this is a full-page placeholder for
// the auth + profile + parallelized inbody/plan/attendance/score reads
// that currently run before anything renders.
export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#000' }}>
      <LoadingSpinner size={40} />
    </div>
  )
}
