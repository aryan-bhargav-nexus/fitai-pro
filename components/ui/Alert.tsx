import type { ReactNode } from 'react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'

interface AlertProps {
  tone?: AlertTone
  title?: string
  children: ReactNode
  context?: BrandContext
  icon?: ReactNode
}

// Foundation Phase 1 — the one shared inline banner/alert, filling a real
// gap (no generic alert primitive existed; MedicalDisclaimer is a one-off
// domain component, not this). Same tone vocabulary as Chip (default/
// accent/success/warning/danger) minus "default", since a neutral alert is
// just an `info` tone here — a quiet, bordered block, never a toast/popup.
export default function Alert({ tone = 'info', title, children, context = 'individual', icon }: AlertProps) {
  const tokens = resolveBrandTokens(context)
  const toneColor = { info: tokens.accent, success: tokens.success, warning: tokens.warning, danger: tokens.danger }[tone]

  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className="flex gap-3 rounded-xl p-4 text-sm"
      style={{ background: `${toneColor}14`, border: `1px solid ${toneColor}40` }}
    >
      {icon && <div className="shrink-0" style={{ color: toneColor }}>{icon}</div>}
      <div className="min-w-0">
        {title && <p className="font-semibold mb-0.5" style={{ color: toneColor }}>{title}</p>}
        <div style={{ color: tokens.textSecondary }}>{children}</div>
      </div>
    </div>
  )
}
