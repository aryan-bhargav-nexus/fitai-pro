'use client'

import type { InBodyReport } from '@/types'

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

const METRICS: MetricDef[] = [
  { key: 'body_fat_percentage', label: 'Body Fat', unit: '%', color: '#22D3EE', goodDirection: 'down' },
  { key: 'smm_kg', label: 'Muscle Mass', unit: ' kg', color: '#3B82F6', goodDirection: 'up' },
  { key: 'weight_kg', label: 'Weight', unit: ' kg', color: '#9b8038', goodDirection: 'down' },
  { key: 'inbody_score', label: 'BCA Score', unit: '', color: '#22D3EE', goodDirection: 'up' },
]

function TrendCard({ history, def }: { history: InBodyReport[]; def: MetricDef }) {
  const pts = history
    .map(r => ({ date: r.created_at, v: r[def.key] as number | null }))
    .filter(p => typeof p.v === 'number') as { date: string; v: number }[]

  if (pts.length === 0) return null

  const first = pts[0].v
  const last = pts[pts.length - 1].v
  const delta = last - first
  const improved = def.goodDirection === 'up' ? delta > 0 : delta < 0
  const flat = delta === 0 || pts.length < 2
  const deltaColor = flat ? 'rgba(255,255,255,0.4)' : improved ? '#4ade80' : '#f87171'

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
    <div className="rounded-2xl p-4" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-white/60 text-sm font-medium">{def.label}</span>
        <span className="text-xs font-mono" style={{ color: deltaColor }}>
          {flat ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)}${def.unit}`}
        </span>
      </div>
      <div className="font-mono font-black text-2xl mb-2" style={{ color: '#3B82F6' }}>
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

export default function ProgressTab({ history }: { history: InBodyReport[] }) {
  if (!history || history.length === 0) {
    return (
      <div className="rounded-2xl p-10 text-center" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="text-4xl mb-4">📈</div>
        <h2 className="font-syne font-bold text-xl text-white mb-2">No data yet</h2>
        <p className="text-white/40">Upload a Body Composition Analysis (BCA) report to start tracking your progress.</p>
      </div>
    )
  }

  const ordered = [...history].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))

  return (
    <div className="space-y-6">
      {history.length < 2 && (
        <div className="rounded-xl px-4 py-3 text-sm text-white/50" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
          Add another BCA report after your next scan to see your trend over time.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {METRICS.map(def => (
          <TrendCard key={def.key as string} history={history} def={def} />
        ))}
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="px-5 py-3 text-sm font-semibold text-white/70" style={{ borderBottom: '1px solid #1a1a1a' }}>
          Report history
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: 480 }}>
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
                <tr key={r.id} style={{ borderTop: i === 0 ? 'none' : '1px solid #1a1a1a' }}>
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
