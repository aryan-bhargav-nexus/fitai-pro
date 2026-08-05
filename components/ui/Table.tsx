import type { HTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react'
import clsx from 'clsx'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface TableProps extends HTMLAttributes<HTMLTableElement> {
  context?: BrandContext
}

// Foundation Phase 1 — the one shared data-table primitive (no equivalent
// existed anywhere in the repo). Deliberately minimal: no built-in sorting/
// pagination/virtualization — those are page-level concerns. This is the
// visual/structural layer only (row hairlines, header treatment, hover
// affordance) so tables stop being reimplemented per-screen with ad hoc
// divs or raw hex borders.
export function Table({ context = 'individual', className, children, ...props }: TableProps) {
  const tokens = resolveBrandTokens(context)
  return (
    <div className="w-full overflow-x-auto rounded-2xl" style={{ border: `1px solid ${tokens.border}` }}>
      <table className={clsx('w-full border-collapse text-sm', className)} {...props}>
        {children}
      </table>
    </div>
  )
}

export function TableHead({ context = 'individual', className, children, ...props }: HTMLAttributes<HTMLTableSectionElement> & { context?: BrandContext }) {
  const tokens = resolveBrandTokens(context)
  return (
    <thead className={className} style={{ background: tokens.surfaceSubtle }} {...props}>
      {children}
    </thead>
  )
}

export function TableBody({ className, children, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={className} {...props}>{children}</tbody>
}

export function TableRow({ context = 'individual', className, children, ...props }: HTMLAttributes<HTMLTableRowElement> & { context?: BrandContext }) {
  const tokens = resolveBrandTokens(context)
  return (
    <tr
      className={clsx('transition-colors hover:bg-surface-elevated/60', className)}
      style={{ borderTop: `1px solid ${tokens.border}` }}
      {...props}
    >
      {children}
    </tr>
  )
}

export function TableHeaderCell({ className, children, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={clsx('px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-fg-muted', className)} {...props}>
      {children}
    </th>
  )
}

export function TableCell({ className, children, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={clsx('px-4 py-3.5 align-middle text-fg text-sm', className)} {...props}>
      {children}
    </td>
  )
}

export default Table
