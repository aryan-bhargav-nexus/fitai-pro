'use client'

import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import type { InBodyReport } from '@/types'
import CoachTip from '@/components/ui/CoachTip'

interface AssessmentTabProps {
  assessment: string
  context?: BrandContext
  /** Optional — same InBody history ProgressTab renders. When at least two
   *  readings are present, shows a one-line delta-vs-prior-reading summary
   *  above the assessment (Vytal OS §13) using the exact same delta logic
   *  as ProgressTab's TrendCard, so the two surfaces never disagree. */
  history?: InBodyReport[]
}

const DELTA_METRIC: { key: 'body_fat_percentage'; label: string; unit: string; goodDirection: 'up' | 'down' } =
  { key: 'body_fat_percentage', label: 'Body fat', unit: '%', goodDirection: 'down' }

function daysBetween(a: string, b: string): number {
  return Math.round((+new Date(b) - +new Date(a)) / 86_400_000)
}

function DeltaSummary({ history, tokens }: { history: InBodyReport[]; tokens: ReturnType<typeof resolveBrandTokens> }) {
  const pts = [...history]
    .sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))
    .map(r => ({ date: r.created_at, v: r[DELTA_METRIC.key] }))
    .filter((p): p is { date: string; v: number } => typeof p.v === 'number')

  if (pts.length < 2) return null

  const prior = pts[pts.length - 2]
  const latest = pts[pts.length - 1]
  const delta = latest.v - prior.v
  if (delta === 0) return null

  const improved = DELTA_METRIC.goodDirection === 'up' ? delta > 0 : delta < 0
  const color = improved ? tokens.success : tokens.danger
  const days = daysBetween(prior.date, latest.date)

  return (
    <div
      className="rounded-xl px-4 py-3 mb-5 text-sm"
      style={{ background: `${color}14`, border: `1px solid ${color}40`, color: tokens.textSecondary }}
    >
      <span style={{ color, fontWeight: 600 }}>
        {DELTA_METRIC.label} {delta > 0 ? '+' : ''}{delta.toFixed(1)}{DELTA_METRIC.unit}
      </span>
      {' '}since your last scan, {days} day{days === 1 ? '' : 's'} ago.
    </div>
  )
}

// Vytal V2 — Plateau Warning: a contextual VYRA card, not a floating overlay
// the member has to go open. Fires only on real data already loaded for
// this tab (the same InBody history DeltaSummary/ProgressTab use) — three
// or more consecutive readings with near-zero body-fat movement, never an
// invented signal.
function PlateauWarning({ history, context }: { history: InBodyReport[]; context: BrandContext }) {
  const pts = [...history]
    .sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))
    .map(r => r[DELTA_METRIC.key])
    .filter((v): v is number => typeof v === 'number')

  if (pts.length < 3) return null
  const lastThree = pts.slice(-3)
  const spread = Math.max(...lastThree) - Math.min(...lastThree)
  if (spread > 0.6) return null // real, if small, movement — not a plateau

  return (
    <div className="mb-5">
      <CoachTip context={context} title="Plateau warning">
        {DELTA_METRIC.label} has barely moved across your last 3 scans. Worth a conversation with your trainer about adjusting the plan before the next one.
      </CoachTip>
    </div>
  )
}

export default function AssessmentTab({ assessment, context = 'gym', history }: AssessmentTabProps) {
  const tokens = resolveBrandTokens(context)

  if (!assessment) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: tokens.textMuted }}>
        No assessment available yet.
      </div>
    )
  }

  return (
    <div
      className="rounded-2xl p-6 md:p-8"
      style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
    >
      {history && <DeltaSummary history={history} tokens={tokens} />}
      {history && <PlateauWarning history={history} context={context} />}
      <div className="markdown-content prose prose-invert max-w-none">
        {assessment.split('\n').map((line, i) => {
          if (line.startsWith('## ')) {
            return (
              <h2
                key={i}
                className="text-base font-bold uppercase tracking-wider mt-8 mb-4 pb-3 flex items-center gap-2"
                style={{ color: tokens.textPrimary, borderBottom: `1px solid ${tokens.border}` }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: tokens.textMuted, display: 'inline-block' }}
                />
                {line.replace('## ', '')}
              </h2>
            )
          }
          if (line.startsWith('### ')) {
            return <h3 key={i} className="font-semibold mt-4 mb-2" style={{ color: tokens.textPrimary }}>{line.replace('### ', '')}</h3>
          }
          if (line.startsWith('- ') || line.startsWith('* ')) {
            return (
              <div key={i} className="flex gap-3 mb-1.5">
                <span style={{ color: tokens.accent, flexShrink: 0, marginTop: 2 }}>•</span>
                <span className="text-sm leading-relaxed" style={{ color: tokens.textSecondary }}>{line.replace(/^[-*] /, '')}</span>
              </div>
            )
          }
          if (line.startsWith('**') && line.endsWith('**')) {
            return <p key={i} className="font-semibold mt-3 mb-1" style={{ color: tokens.textPrimary }}>{line.replace(/\*\*/g, '')}</p>
          }
          if (line.trim() === '') {
            return <div key={i} className="h-2" />
          }
          return (
            <p key={i} className="text-sm leading-relaxed mb-1" style={{ color: tokens.textSecondary }}>
              {line.replace(/\*\*([^*]+)\*\*/g, (_, t) => t)}
            </p>
          )
        })}
      </div>
    </div>
  )
}
