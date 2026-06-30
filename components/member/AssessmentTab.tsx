'use client'

interface AssessmentTabProps {
  assessment: string
}

export default function AssessmentTab({ assessment }: AssessmentTabProps) {
  if (!assessment) {
    return (
      <div className="flex items-center justify-center py-20 text-white/30">
        No assessment available yet.
      </div>
    )
  }

  return (
    <div
      className="rounded-2xl p-6 md:p-8"
      style={{ background: '#111', border: '1px solid #1a1a1a' }}
    >
      <div className="markdown-content prose prose-invert max-w-none">
        {assessment.split('\n').map((line, i) => {
          if (line.startsWith('## ')) {
            return (
              <h2
                key={i}
                className="text-base font-bold uppercase tracking-wider mt-8 mb-4 pb-3 flex items-center gap-2"
                style={{ color: '#C9A84C', borderBottom: '1px solid #1a1a1a' }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: '#C9A84C', display: 'inline-block' }}
                />
                {line.replace('## ', '')}
              </h2>
            )
          }
          if (line.startsWith('### ')) {
            return <h3 key={i} className="text-white font-semibold mt-4 mb-2">{line.replace('### ', '')}</h3>
          }
          if (line.startsWith('- ') || line.startsWith('* ')) {
            return (
              <div key={i} className="flex gap-3 mb-1.5">
                <span style={{ color: '#C9A84C', flexShrink: 0, marginTop: 2 }}>•</span>
                <span className="text-white/70 text-sm leading-relaxed">{line.replace(/^[-*] /, '')}</span>
              </div>
            )
          }
          if (line.startsWith('**') && line.endsWith('**')) {
            return <p key={i} className="font-semibold text-white mt-3 mb-1">{line.replace(/\*\*/g, '')}</p>
          }
          if (line.trim() === '') {
            return <div key={i} className="h-2" />
          }
          return (
            <p key={i} className="text-white/65 text-sm leading-relaxed mb-1">
              {line.replace(/\*\*([^*]+)\*\*/g, (_, t) => t)}
            </p>
          )
        })}
      </div>
    </div>
  )
}
