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
      {icon && <div className="mb-4 flex justify-center">{icon}</div>}
      <h2 className="font-syne font-bold text-xl text-white mb-3">{title}</h2>
      <p className="text-white/50 text-sm leading-relaxed mb-6">{description}</p>
      {action && (
        <Link
          href={action.href}
          className="inline-block px-5 py-2.5 rounded-xl font-semibold text-black text-sm"
          style={{ background: tokens.accentGradient }}
        >
          {action.label}
        </Link>
      )}
    </div>
  )
}
