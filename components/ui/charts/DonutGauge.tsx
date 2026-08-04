import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface DonutSegment {
  label: string
  count: number
  tone: 'accent' | 'success' | 'warning' | 'muted'
}

interface DonutGaugeProps {
  title: string
  /** Center percentage (0-100) and the caption under it, e.g. "68%" / "On Track". */
  percent: number
  caption: string
  segments: DonutSegment[]
  context?: BrandContext
}

const R = 52
const CIRC = 2 * Math.PI * R

// Vytal V2 Milestone 3 — the reference's "Goal Achievement" radial gauge:
// a ring showing `percent`, a centered number+caption, and a side legend
// of segment counts. Pure SVG, no charting dependency.
export default function DonutGauge({ title, percent, caption, segments, context = 'gym' }: DonutGaugeProps) {
  const tokens = resolveBrandTokens(context)
  const toneColor = (tone: DonutSegment['tone']) =>
    tone === 'accent' ? tokens.accent : tone === 'success' ? tokens.success : tone === 'warning' ? tokens.warning : tokens.textMuted

  const dash = (Math.min(100, Math.max(0, percent)) / 100) * CIRC

  return (
    <div className="rounded-2xl p-5" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="text-sm font-semibold mb-4" style={{ color: tokens.textPrimary }}>{title}</div>

      <div className="flex items-center justify-center mb-4">
        <svg viewBox="0 0 130 130" width={140} height={140}>
          <circle cx="65" cy="65" r={R} fill="none" stroke={tokens.border} strokeWidth="10" />
          <circle
            cx="65" cy="65" r={R} fill="none"
            stroke={tokens.accent} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${dash} ${CIRC - dash}`}
            transform="rotate(-90 65 65)"
          />
          <text x="65" y="61" textAnchor="middle" fontSize="22" fontWeight="700" fill={tokens.textPrimary} fontFamily="var(--font-dm-mono), monospace">
            {percent}%
          </text>
          <text x="65" y="78" textAnchor="middle" fontSize="10" fill={tokens.textMuted}>
            {caption}
          </text>
        </svg>
      </div>

      <div className="space-y-2">
        {segments.map((s, i) => (
          <div key={i} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2" style={{ color: tokens.textSecondary }}>
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: toneColor(s.tone) }} />
              {s.label}
            </div>
            <span className="font-mono font-semibold" style={{ color: tokens.textPrimary }}>{s.count}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
