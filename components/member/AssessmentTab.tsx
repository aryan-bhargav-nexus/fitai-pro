'use client'

import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface AssessmentTabProps {
  assessment: string
  context?: BrandContext
}

export default function AssessmentTab({ assessment, context = 'gym' }: AssessmentTabProps) {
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
      <div className="markdown-content prose prose-invert max-w-none">
        {assessment.split('\n').map((line, i) => {
          if (line.startsWith('## ')) {
            return (
              <h2
                key={i}
                className="text-base font-bold uppercase tracking-wider mt-8 mb-4 pb-3 flex items-center gap-2"
                style={{ color: tokens.accent, borderBottom: `1px solid ${tokens.border}` }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: tokens.accent, display: 'inline-block' }}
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
