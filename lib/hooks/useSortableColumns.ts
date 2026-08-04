'use client'

import { useMemo, useState } from 'react'

export type SortDirection = 'ascending' | 'descending'

// Vytal OS §20 — the one shared sort recipe every authenticated table
// composes with `Table`/`Pagination`/filter-chips, instead of each screen
// reinventing click-to-sort. Accessors are keyed by column id rather than
// `keyof T` directly, since real columns are often derived (a nested field,
// a computed value) rather than a plain top-level property.
export function useSortableColumns<T>(
  items: T[],
  accessors: Record<string, (item: T) => string | number | null>,
  initialKey?: string,
) {
  const [sortKey, setSortKey] = useState<string | null>(initialKey ?? null)
  const [direction, setDirection] = useState<SortDirection>('ascending')

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setDirection(d => (d === 'ascending' ? 'descending' : 'ascending'))
    } else {
      setSortKey(key)
      setDirection('ascending')
    }
  }

  const sorted = useMemo(() => {
    if (!sortKey || !accessors[sortKey]) return items
    const accessor = accessors[sortKey]
    const sign = direction === 'ascending' ? 1 : -1
    return [...items].sort((a, b) => {
      const av = accessor(a)
      const bv = accessor(b)
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (av < bv) return -1 * sign
      if (av > bv) return 1 * sign
      return 0
    })
  }, [items, sortKey, direction, accessors])

  // For an <th aria-sort="ascending"|"descending"|"none"> per §20 Accessibility.
  const ariaSortFor = (key: string): SortDirection | 'none' => (sortKey === key ? direction : 'none')

  return { sorted, sortKey, direction, toggleSort, ariaSortFor }
}
