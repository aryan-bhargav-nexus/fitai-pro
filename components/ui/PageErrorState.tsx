'use client'

import { useRouter } from 'next/navigation'

interface PageErrorStateProps {
  message: string
}

// A retryable error block for server-rendered pages whose data fetch
// failed. Router.refresh() re-runs the server component's fetch without a
// full page reload — the same "try again" affordance every failed request
// should have instead of a dead-end message.
export default function PageErrorState({ message }: PageErrorStateProps) {
  const router = useRouter()
  return (
    <div className="rounded-2xl p-6 bg-danger/10 border border-danger/25 flex items-center justify-between gap-4 flex-wrap">
      <p className="text-white/60 text-sm">{message}</p>
      <button
        type="button"
        onClick={() => router.refresh()}
        className="text-xs font-semibold px-3 py-1.5 rounded-xl shrink-0 transition-colors hover:brightness-125"
        style={{ background: 'rgba(255,255,255,0.08)', color: 'white' }}
      >
        Try again
      </button>
    </div>
  )
}
