'use client'

import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface LineChartSeries {
  label: string
  values: number[]
  /** 'accent' renders solid+bright (the one meaningful line); 'muted' renders a faint gray comparison line. */
  tone?: 'accent' | 'muted'
}

interface LineChartCardProps {
  title: string
  /** X-axis labels, same length as each series' values. */
  xLabels: string[]
  series: LineChartSeries[]
  context?: BrandContext
}

// Vytal V2 Milestone 3 — the reference's "Member Progress Overview" multi-
// line chart: monochrome grid, one accent line, muted comparison lines,
// bottom legend. Hand-rolled SVG (no charting dependency), generalizing the
// point-mapping math already used by ProgressTab's TrendCard so both share
// one implementation instead of two ad hoc ones.
export default function LineChartCard({ title, xLabels, series, context = 'gym' }: LineChartCardProps) {
  const tokens = resolveBrandTokens(context)
  const W = 600
  const H = 220
  const padY = 16

  const allValues = series.flatMap(s => s.values)
  const min = Math.min(...allValues, 0)
  const max = Math.max(...allValues, 1)
  const span = max - min || 1
  const n = xLabels.length

  const toPoints = (values: number[]) =>
    values.map((v, i) => {
      const x = n <= 1 ? W / 2 : (i / (n - 1)) * W
      const y = H - padY - ((v - min) / span) * (H - padY * 2)
      return { x, y }
    })

  const gridLines = [0, 0.25, 0.5, 0.75, 1]

  return (
    <div className="rounded-2xl p-5" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="text-sm font-semibold mb-4" style={{ color: tokens.textPrimary }}>{title}</div>

      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: 220 }}>
        {gridLines.map(g => (
          <line
            key={g}
            x1={0} x2={W}
            y1={padY + g * (H - padY * 2)} y2={padY + g * (H - padY * 2)}
            stroke={tokens.border}
            strokeDasharray="2 4"
            strokeWidth="1"
          />
        ))}

        {series.map((s, si) => {
          const pts = toPoints(s.values)
          const line = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
          const isAccent = (s.tone ?? 'muted') === 'accent'
          const stroke = isAccent ? tokens.accent : `${tokens.textMuted}66`
          return (
            <g key={si}>
              <polyline points={line} fill="none" stroke={stroke} strokeWidth={isAccent ? 2 : 1.5} strokeLinejoin="round" strokeLinecap="round" />
              {isAccent && pts.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={tokens.accent} />
              ))}
            </g>
          )
        })}
      </svg>

      <div className="flex justify-between mt-1 text-[10px] font-mono" style={{ color: tokens.textMuted }}>
        {xLabels.map((l, i) => <span key={i}>{l}</span>)}
      </div>

      <div className="flex flex-wrap gap-4 mt-4 pt-4" style={{ borderTop: `1px solid ${tokens.border}` }}>
        {series.map((s, i) => (
          <div key={i} className="flex items-center gap-1.5 text-xs" style={{ color: tokens.textSecondary }}>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: (s.tone ?? 'muted') === 'accent' ? tokens.accent : tokens.textMuted }}
            />
            {s.label}
          </div>
        ))}
      </div>
    </div>
  )
}
