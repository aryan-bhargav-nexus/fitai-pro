import LoadingSpinner from '@/components/ui/LoadingSpinner'

export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#000' }}>
      <LoadingSpinner size={36} />
    </div>
  )
}
