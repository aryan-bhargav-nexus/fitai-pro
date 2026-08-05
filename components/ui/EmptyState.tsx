import Link from 'next/link'
import type { ReactNode } from 'react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface EmptyStateProps {
  title: string
  description: string
  action?: { label: string; href: string }
  context?: BrandContext
  icon?: ReactNode
}

// Foundation Phase 1 — promoted from components/individual-app/EmptyState.tsx
// into the shared primitive set, generalized with a `context` prop the same
// way Button/Card/Chip already are, so Gym/Trainer surfaces get the same
// "every empty state teaches something and invites a next action" pattern
// instead of a bare "nothing here." Visual output for existing Individual
// call sites is unchanged (same markup, same default context).
export default function EmptyState({ title, description, action, context = 'individual', icon }: EmptyStateProps) {
  const tokens = resolveBrandTokens(context)
  return (
    <div
      className="rounded-2xl p-8 md:p-12 text-center max-w-lg"
      style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
    >
      {icon && <div className="mb-4 flex justify-center" style={{ color: tokens.textMuted }} aria-hidden="true">{icon}</div>}
      <h2 className="font-syne font-bold text-xl mb-3" style={{ color: tokens.textPrimary }}>{title}</h2>
      <p className="text-sm leading-relaxed mb-6" style={{ color: tokens.textSecondary }}>{description}</p>
      {action && (
        <Link
          href={action.href}
          className="inline-block px-5 py-2.5 rounded-xl font-semibold text-sm"
          style={{ background: '#F5F5F7', color: '#0E0E10' }}
        >
          {action.label}
        </Link>
      )}
    </div>
  )
}
