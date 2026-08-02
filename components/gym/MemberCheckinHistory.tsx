'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { resolveBrandTokens } from '@/lib/design/theme'

interface CheckinRow {
  id: string
  completed_at: string
  energy_score: number
  recovery_score: number
  soreness_score: number
  workout_difficulty_score: number
  nutrition_adherence_score: number
  optional_note: string | null
}

const DIMENSIONS: { key: keyof CheckinRow; label: string }[] = [
  { key: 'energy_score', label: 'Energy' },
  { key: 'recovery_score', label: 'Recovery' },
  { key: 'soreness_score', label: 'Soreness' },
  { key: 'workout_difficulty_score', label: 'Workout fit' },
  { key: 'nutrition_adherence_score', label: 'Nutrition' },
]

// Staff visibility for weekly check-ins — a direct, RLS-gated client read,
// matching the existing "View Plans" pattern in GymDashboardClient.tsx
// rather than a new API route. RLS (weekly_checkins "Gym staff can view
// their gym checkins" policy) is what actually enforces gym-scoping here.
export default function MemberCheckinHistory({ memberId }: { memberId: string }) {
  const supabase = createClient()
  const tokens = resolveBrandTokens('gym')
  const [loading, setLoading] = useState(true)
  const [checkins, setCheckins] = useState<CheckinRow[]>([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    supabase
      .from('weekly_checkins')
      .select('id, completed_at, energy_score, recovery_score, soreness_score, workout_difficulty_score, nutrition_adherence_score, optional_note')
      .eq('member_id', memberId)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (!cancelled) { setCheckins((data as CheckinRow[]) || []); setLoading(false) }
      })
    return () => { cancelled = true }
  }, [memberId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return null
  if (checkins.length === 0) {
    return <p className="text-xs mb-6" style={{ color: tokens.textMuted }}>No completed weekly check-ins yet.</p>
  }

  const latest = checkins[0]

  return (
    <div className="rounded-2xl p-4 mb-6" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: tokens.textSecondary }}>Weekly Check-Ins</h3>
        <span className="text-xs" style={{ color: tokens.textMuted }}>Latest: {new Date(latest.completed_at).toLocaleDateString('en-GB')}</span>
      </div>
      <div className="grid grid-cols-5 gap-2 mb-3">
        {DIMENSIONS.map(d => (
          <div key={d.key} className="text-center rounded-xl p-2" style={{ background: tokens.surfaceSubtle }}>
            <div className="font-mono font-bold text-sm" style={{ color: tokens.textPrimary }}>{latest[d.key]}</div>
            <div className="text-[10px] leading-tight" style={{ color: tokens.textMuted }}>{d.label}</div>
          </div>
        ))}
      </div>
      {latest.optional_note && <p className="text-xs italic mb-2" style={{ color: tokens.textMuted }}>&ldquo;{latest.optional_note}&rdquo;</p>}
      {checkins.length > 1 && (
        <p className="text-xs" style={{ color: tokens.textMuted }}>{checkins.length - 1} earlier check-in{checkins.length - 1 === 1 ? '' : 's'} on record.</p>
      )}
    </div>
  )
}
