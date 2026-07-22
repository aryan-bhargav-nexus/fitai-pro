import LoadingSpinner from '@/components/ui/LoadingSpinner'

// No layout.tsx wraps this route (unlike /individual/app), so this is a
// full-page placeholder for the auth + profile + members query chain that
// currently runs before anything renders.
export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#000' }}>
      <LoadingSpinner size={40} />
    </div>
  )
}
