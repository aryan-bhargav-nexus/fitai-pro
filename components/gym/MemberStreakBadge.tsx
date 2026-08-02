'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import StreakBadge from '@/components/ui/StreakBadge'

interface StreakRow {
  current_streak: number
  longest_streak: number
}

// Gym-staff view of a member's attendance streak — a direct, RLS-gated
// client read, matching the existing MemberCheckinHistory pattern rather
// than a new API route.
export default function MemberStreakBadge({ memberId }: { memberId: string }) {
  const supabase = createClient()
  const [streak, setStreak] = useState<StreakRow | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoaded(false)
    supabase
      .from('streaks')
      .select('current_streak, longest_streak')
      .eq('member_id', memberId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) { setStreak((data as StreakRow) || null); setLoaded(true) }
      })
    return () => { cancelled = true }
  }, [memberId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!loaded) return null
  return <StreakBadge context="gym" current={streak?.current_streak ?? 0} longest={streak?.longest_streak ?? 0} size="sm" />
}
