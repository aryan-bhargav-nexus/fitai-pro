'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

// Phase 3 Part 5 — explicit, user-triggered next-block generation. Never
// automatic: a finished block just sits there until the person clicks this.
// This IS "a user-triggered plan regeneration" in Phase 6 Part 3's sense —
// tagged `source: 'regeneration'` so /api/generate-plans meters it against
// the regeneration entitlement, never the BCA entitlement, and never a
// shared pool. If it's exhausted, the honest 403 the API already returns is
// shown directly rather than a second, possibly-inconsistent check here.
export default function NextBlockButton() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [exhausted, setExhausted] = useState<string | null>(null)

  const start = async () => {
    setLoading(true)
    try {
      const supabase = (await import('@/lib/supabase/client')).createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/individual/login'); return }

      const res = await fetch('/api/generate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: user.id, source: 'regeneration', audience: 'individual' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (data.needsUpgrade) {
          setExhausted(data.error || "You've used your available plan refreshes for this period.")
        } else {
          toast.error(data.error || 'Could not start your next block.')
        }
        setLoading(false)
        return
      }
      toast.success('Your next 4-week block is ready.')
      router.refresh()
    } catch {
      toast.error('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  if (exhausted) {
    return (
      <div className="mt-5 max-w-md mx-auto">
        <p className="text-sm mb-4" style={{ color: tokens.textMuted }}>{exhausted}</p>
        <Link href="/upgrade" className="inline-block px-6 py-3 rounded-xl font-bold text-black text-sm" style={{ background: tokens.accentGradient }}>
          View plans
        </Link>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={loading}
      className="inline-block mt-5 px-6 py-3 rounded-xl font-bold text-black text-sm"
      style={{ background: loading ? `${tokens.accent}66` : tokens.accentGradient }}
    >
      {loading ? 'Starting your next block...' : 'Start your next block'}
    </button>
  )
}
