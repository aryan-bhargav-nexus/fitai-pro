import type { CSSProperties } from 'react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

// Phase 4A Step 8 — shared skeleton primitives. Pure CSS (`animate-pulse`),
// no client JS needed, so these stay plain server components and can drop
// straight into a route's loading.tsx without adding to the client bundle.
// Never fakes real content/numbers — shape only.

export function SkeletonText({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={clsx('rounded-md bg-white/10 animate-pulse', className)} style={style} />
}

interface SkeletonCardProps {
  context?: ThemeContext
  /** Number of body lines below the title bar. */
  lines?: number
  className?: string
}

export function SkeletonCard({ context = 'individual', lines = 2, className }: SkeletonCardProps) {
  const tokens = resolveTokens(context)
  return (
    <div className={clsx('rounded-2xl p-5', className)} style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <SkeletonText className="h-3 w-24 mb-3" />
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonText key={i} className={clsx('h-3 mb-2 last:mb-0', i === lines - 1 && 'w-3/5')} style={i === lines - 1 ? undefined : { width: '90%' }} />
      ))}
    </div>
  )
}

interface SkeletonListRowProps {
  context?: ThemeContext
  className?: string
}

export function SkeletonListRow({ context = 'individual', className }: SkeletonListRowProps) {
  const tokens = resolveTokens(context)
  return (
    <div className={clsx('rounded-xl p-4 flex items-center gap-3', className)} style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="h-9 w-9 rounded-full bg-white/10 animate-pulse shrink-0" />
      <div className="flex-1 space-y-2">
        <SkeletonText className="h-3 w-1/2" />
        <SkeletonText className="h-2.5 w-1/3" />
      </div>
    </div>
  )
}
