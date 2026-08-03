'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { neutral } from '@/lib/design/primitives'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  context?: BrandContext
  className?: string
}

// Design-system foundation — the one shared Pagination control. Numbered
// buttons with ellipsis truncation for large page counts (always shows
// first, last, current, and one neighbor on each side), plus prev/next
// arrow buttons. Native <button> elements throughout (no custom ARIA
// widget needed — a nav of buttons with aria-current is the correct,
// simplest pattern per the WAI-ARIA APG).
function getPageList(page: number, totalPages: number): (number | 'ellipsis')[] {
  const pages: (number | 'ellipsis')[] = []
  const add = (p: number) => pages.push(p)

  const showRange = new Set<number>()
  showRange.add(1)
  showRange.add(totalPages)
  for (let p = page - 1; p <= page + 1; p++) {
    if (p >= 1 && p <= totalPages) showRange.add(p)
  }

  const sorted = Array.from(showRange).sort((a, b) => a - b)
  let prev: number | null = null
  for (const p of sorted) {
    if (prev !== null && p - prev > 1) pages.push('ellipsis')
    add(p)
    prev = p
  }
  return pages
}

export default function Pagination({ page, totalPages, onPageChange, context = 'individual', className }: PaginationProps) {
  const tokens = resolveBrandTokens(context)
  if (totalPages <= 0) return null

  const pages = getPageList(page, totalPages)

  const baseBtn = 'inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-input text-sm font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40'

  return (
    <nav aria-label="Pagination" className={clsx('flex items-center gap-1.5', className)}>
      <button
        type="button"
        className={baseBtn}
        style={{ color: tokens.textSecondary }}
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft size={16} />
      </button>

      {pages.map((p, i) =>
        p === 'ellipsis' ? (
          <span key={`ellipsis-${i}`} className="px-1 text-sm select-none" style={{ color: tokens.textMuted }} aria-hidden="true">
            &#8230;
          </span>
        ) : (
          <button
            key={p}
            type="button"
            className={baseBtn}
            style={
              p === page
                ? { background: tokens.accentGradient, color: neutral[1000] }
                : { background: 'transparent', color: tokens.textSecondary }
            }
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ),
      )}

      <button
        type="button"
        className={baseBtn}
        style={{ color: tokens.textSecondary }}
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  )
}
