import type { ReactNode } from 'react'
import clsx from 'clsx'

interface SectionHeaderProps {
  title: string
  description?: string
  /** Rendered top-right — a link/button/pill, whatever the page needs. */
  action?: ReactNode
  className?: string
}

// Phase 4A Step 9 — the exact title+description(+optional action) markup
// found duplicated verbatim across 15 Individual pages (Home, Training,
// Nutrition, Progress, Profile, Settings, Subscription, ...). Only the
// title/description text and an optional action node vary per page.
export default function SectionHeader({ title, description, action, className }: SectionHeaderProps) {
  return (
    <div className={clsx('flex items-start justify-between gap-4 mb-6', className)}>
      <div>
        <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">{title}</h1>
        {description && <p className="text-white/40 text-sm">{description}</p>}
      </div>
      {action && <div className="shrink-0 mt-1">{action}</div>}
    </div>
  )
}
