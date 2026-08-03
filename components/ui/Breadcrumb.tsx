import { ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface BreadcrumbItem {
  label: string
  href?: string
}

interface BreadcrumbProps {
  items: BreadcrumbItem[]
  context?: BrandContext
  className?: string
}

// Design-system foundation — the one shared Breadcrumb trail. An <ol> of
// links (native semantics, nav aria-label="Breadcrumb") with a ChevronRight
// separator between items; the final item renders as plain text with
// aria-current="page" rather than a link, since it represents the current
// location.
export default function Breadcrumb({ items, context = 'individual', className }: BreadcrumbProps) {
  const tokens = resolveBrandTokens(context)
  if (items.length === 0) return null

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        {items.map((item, i) => {
          const isLast = i === items.length - 1
          return (
            <li key={i} className="flex items-center gap-1.5">
              {i > 0 && (
                <ChevronRight size={14} aria-hidden="true" style={{ color: tokens.textMuted }} />
              )}
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={clsx('font-semibold', !isLast && 'font-medium')}
                  style={{ color: isLast ? tokens.textPrimary : tokens.textSecondary }}
                >
                  {item.label}
                </span>
              ) : (
                <a
                  href={item.href}
                  className="font-medium rounded-input transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  style={{ color: tokens.textSecondary }}
                >
                  {item.label}
                </a>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
