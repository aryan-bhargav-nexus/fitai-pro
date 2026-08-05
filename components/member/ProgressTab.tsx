'use client'

import type { InBodyReport } from '@/types'
import { resolveWorkoutColors, type WorkoutVisualContext } from '@/components/workout/palette'
import MyGamification from '@/components/member/MyGamification'
import CoachTip from '@/components/ui/CoachTip'
import { LineChart } from 'lucide-react'

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })
}

interface MetricDef {
  key: keyof InBodyReport
  label: string
  unit: string
  color: string
  goodDirection: 'up' | 'down'
}

// Brand kit CHARTS spec — monochrome grid, muted secondary lines, one active
// blue "hero" series (Muscle Mass, the metric the workout/nutrition plan is
// most directly optimizing for) rather than every metric competing for the
// same accent.
const METRICS: MetricDef[] = [
  { key: 'body_fat_percentage', label: 'Body Fat', unit: '%', color: '#73757D', goodDirection: 'down' },
  { key: 'smm_kg', label: 'Muscle Mass', unit: ' kg', color: '#3B82F6', goodDirection: 'up' },
  { key: 'weight_kg', label: 'Weight', unit: ' kg', color: '#73757D', goodDirection: 'down' },
  { key: 'inbody_score', label: 'BCA Score', unit: '', color: '#73757D', goodDirection: 'up' },
]

function TrendCard({ history, def, cardBg, cardBorder }: { history: InBodyReport[]; def: MetricDef; cardBg: string; cardBorder: string }) {
  const pts = history
    .map(r => ({ date: r.created_at, v: r[def.key] as number | null }))
    .filter(p => typeof p.v === 'number') as { date: string; v: number }[]

  if (pts.length === 0) return null

  const first = pts[0].v
  const last = pts[pts.length - 1].v
  const delta = last - first
  const improved = def.goodDirection === 'up' ? delta > 0 : delta < 0
  const flat = delta === 0 || pts.length < 2
  const deltaColor = flat ? 'rgb(var(--color-fg) / 0.4)' : improved ? 'rgb(var(--color-success))' : 'rgb(var(--color-danger))'

  const W = 100
  const H = 36
  const values = pts.map(p => p.v)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const coords = pts.map((p, i) => {
    const x = pts.length === 1 ? W / 2 : (i / (pts.length - 1)) * W
    const y = H - ((p.v - min) / span) * (H - 6) - 3
    return { x, y }
  })
  const line = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')

  return (
    <div className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${cardBorder}` }}>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-white/60 text-sm font-medium">{def.label}</span>
        <span className="text-xs font-mono" style={{ color: deltaColor }}>
          {flat ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)}${def.unit}`}
        </span>
      </div>
      <div className="font-mono font-black text-2xl mb-2" style={{ color: 'rgb(var(--color-fg))' }}>
        {last}{def.unit}
      </div>
      {pts.length >= 2 ? (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: 40 }}>
          <polyline points={line} fill="none" stroke={def.color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
          {coords.map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r="1.6" fill={def.color} />
          ))}
        </svg>
      ) : (
        <div className="text-white/25 text-xs h-10 flex items-center">One reading so far</div>
      )}
    </div>
  )
}

interface ProgressTabProps {
  history: InBodyReport[]
  /** Which product's palette to render with — defaults to 'gym' so the
   *  existing Gym member dashboard call site (which passes no context) is
   *  visually unchanged. Individual passes 'individual' explicitly so this
   *  shared component renders in Individual's navy/emerald identity instead
   *  of always falling back to Gym's black palette regardless of who's
   *  looking at it. */
  context?: WorkoutVisualContext
  /** Own profile id, for the streak/badges panel — optional so existing
   *  call sites keep compiling; omit it and that panel just doesn't render. */
  memberId?: string
}

export default function ProgressTab({ history, context = 'gym', memberId }: ProgressTabProps) {
  const COLORS = resolveWorkoutColors(context)

  if (!history || history.length === 0) {
    return (
      <div className="space-y-6">
        {memberId && <MyGamification memberId={memberId} context={context} />}
        <div className="rounded-2xl p-10 text-center" style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}>
          <LineChart size={32} className="mx-auto mb-4" style={{ color: COLORS.textFaint }} aria-hidden="true" />
          <h2 className="font-syne font-bold text-xl text-white mb-2">No data yet</h2>
          <p className="text-white/40">Upload a Body Composition Analysis (BCA) report to start tracking your progress.</p>
        </div>
      </div>
    )
  }

  const ordered = [...history].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))

  // Vytal V2 — VYRA's default presence on Progress is a contextual insight
  // card, not the floating overlay (which used to be the only way to learn
  // "is this trend good"). Computed entirely from the report history already
  // loaded for this tab — no new fetch, no invented data.
  const weeklyInsight = (() => {
    if (history.length < 2) return null
    let best: { label: string; delta: number; unit: string } | null = null
    for (const def of METRICS) {
      const pts = history
        .map(r => r[def.key] as number | null)
        .filter((v): v is number => typeof v === 'number')
      if (pts.length < 2) continue
      const delta = pts[pts.length - 1] - pts[0]
      const improved = def.goodDirection === 'up' ? delta > 0 : delta < 0
      if (improved && (!best || Math.abs(delta) > Math.abs(best.delta))) {
        best = { label: def.label, delta, unit: def.unit }
      }
    }
    if (!best || best.delta === 0) return null
    return `${best.label} has moved ${best.delta > 0 ? '+' : ''}${best.delta.toFixed(1)}${best.unit} in the right direction since your first scan — keep the current plan running.`
  })()

  return (
    <div className="space-y-6">
      {memberId && <MyGamification memberId={memberId} context={context} />}
      {weeklyInsight && (
        <CoachTip context={context} title="Weekly insight">
          {weeklyInsight}
        </CoachTip>
      )}
      {history.length < 2 && (
        <div className="rounded-xl px-4 py-3 text-sm text-white/50" style={{ background: 'rgb(var(--color-accent) / 0.06)', border: '1px solid rgb(var(--color-accent) / 0.15)' }}>
          Add another BCA report after your next scan to see your trend over time.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {METRICS.map(def => (
          <TrendCard key={def.key as string} history={history} def={def} cardBg={COLORS.card} cardBorder={COLORS.cardBorder} />
        ))}
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}>
        <div className="px-5 py-3 text-sm font-semibold text-white/70" style={{ borderBottom: `1px solid ${COLORS.cardBorder}` }}>
          Report history
        </div>

        {/* Mobile: one stacked card per reading — no horizontal scroll to
            read a value (Part D/Q). Desktop keeps the denser table. */}
        <div className="sm:hidden">
          {ordered.map((r, i) => (
            <div key={r.id} className="px-5 py-3" style={{ borderTop: i === 0 ? 'none' : `1px solid ${COLORS.cardBorder}` }}>
              <div className="text-white/80 text-sm mb-1.5">{fmtDate(r.created_at)}</div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono text-white/60">
                <div><span className="text-white/30">Wt </span>{r.weight_kg != null ? `${r.weight_kg}kg` : '—'}</div>
                <div><span className="text-white/30">BF </span>{r.body_fat_percentage != null ? `${r.body_fat_percentage}%` : '—'}</div>
                <div><span className="text-white/30">SMM </span>{r.smm_kg != null ? `${r.smm_kg}kg` : '—'}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-white/40 text-xs uppercase tracking-wider">
                <th className="text-left font-medium px-5 py-3">Date</th>
                <th className="text-right font-medium px-3 py-3">Weight</th>
                <th className="text-right font-medium px-3 py-3">Body Fat</th>
                <th className="text-right font-medium px-3 py-3">Muscle</th>
                <th className="text-right font-medium px-5 py-3">Score</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((r, i) => (
                <tr key={r.id} style={{ borderTop: i === 0 ? 'none' : `1px solid ${COLORS.cardBorder}` }}>
                  <td className="text-left px-5 py-3 text-white/80">{fmtDate(r.created_at)}</td>
                  <td className="text-right px-3 py-3 text-white/60 font-mono">{r.weight_kg != null ? `${r.weight_kg} kg` : '—'}</td>
                  <td className="text-right px-3 py-3 text-white/60 font-mono">{r.body_fat_percentage != null ? `${r.body_fat_percentage}%` : '—'}</td>
                  <td className="text-right px-3 py-3 text-white/60 font-mono">{r.smm_kg != null ? `${r.smm_kg} kg` : '—'}</td>
                  <td className="text-right px-5 py-3 text-white/60 font-mono">{r.inbody_score != null ? r.inbody_score : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
