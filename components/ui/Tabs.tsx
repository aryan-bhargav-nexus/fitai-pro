'use client'

import * as RadixTabs from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { neutral } from '@/lib/design/primitives'

// Foundation Phase 1 — the one shared Tabs, built on @radix-ui/react-tabs
// (installed since the original member-app build, never wired up — see
// Sheet.tsx's comment on the same gap). Radix gives roving-tabindex
// keyboard nav (arrow keys, Home/End) and correct aria-selected/aria-
// controls wiring for free, which a hand-rolled version would have to
// reimplement. `context` picks the palette the same way every other shared
// primitive does.
export interface TabItem {
  value: string
  label: ReactNode
}

interface TabsProps {
  items: TabItem[]
  value: string
  onValueChange: (value: string) => void
  context?: BrandContext
  className?: string
  children?: ReactNode
}

export function Tabs({ items, value, onValueChange, context = 'individual', className, children }: TabsProps) {
  const tokens = resolveBrandTokens(context)
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange} className={className}>
      <RadixTabs.List
        className="inline-flex items-center gap-1 rounded-xl p-1"
        style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}
      >
        {items.map((item) => {
          const active = value === item.value
          return (
            <RadixTabs.Trigger
              key={item.value}
              value={item.value}
              className={clsx(
                'min-h-[36px] rounded-lg px-3.5 text-sm font-semibold transition-colors',
                !active && 'opacity-60 hover:opacity-100',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
              )}
              style={active ? { background: tokens.accentGradient, color: neutral[0] } : { color: tokens.textPrimary }}
            >
              {item.label}
            </RadixTabs.Trigger>
          )
        })}
      </RadixTabs.List>
      {children}
    </RadixTabs.Root>
  )
}

export const TabsContent = RadixTabs.Content

export default Tabs
