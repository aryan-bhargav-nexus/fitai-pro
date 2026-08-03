'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { Search } from 'lucide-react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface CommandPaletteItem {
  id: string
  label: string
  onSelect: () => void
  icon?: ReactNode
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  items: CommandPaletteItem[]
  context?: BrandContext
  placeholder?: string
}

// Design-system foundation phase — CommandPalette renders inside the same
// centered-overlay shell as Modal.tsx (same backdrop, scale+fade entrance,
// role="dialog" aria-modal="true", Escape/scroll-lock/focus-restore shell
// logic) but with a search input (styled to match Input.tsx's conventions:
// rounded-input, tokens.surface background, focus-visible ring) that filters
// a flat `items` list by substring match on `label`, plus arrow-key roving
// focus between the filtered results — following DropdownMenu.tsx's pattern,
// except focus is kept on the text input (so typing is uninterrupted) and an
// `activeIndex` is tracked/highlighted instead of moving DOM focus between
// item buttons, which is the standard command-palette keyboard model.
//
// z-index: uses z-[45], one step above zLayer.modal (40) rather than
// zLayer.modal itself. A command palette is commonly triggered from within
// an already-open Modal (e.g. a "switch project" command while a settings
// Modal is open), and if both used the same z-[40] the later-mounted one
// would only win by DOM order, which is fragile. z-[45] guarantees
// CommandPalette always renders above any Modal/Drawer regardless of mount
// order, while staying below zLayer.toast (50).
export default function CommandPalette({ open, onClose, items, context = 'individual', placeholder = 'Type a command or search…' }: CommandPaletteProps) {
  const tokens = resolveBrandTokens(context)
  const reducedMotion = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => item.label.toLowerCase().includes(q))
  }, [items, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    setQuery('')
    inputRef.current?.focus()

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (filteredItems.length === 0) return
      setActiveIndex((i) => (i + 1) % filteredItems.length)
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (filteredItems.length === 0) return
      setActiveIndex((i) => (i - 1 + filteredItems.length) % filteredItems.length)
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const item = filteredItems[activeIndex]
      if (item) {
        item.onSelect()
        onClose()
      }
    }
  }

  const fastFade = { duration: reducedMotion ? 0 : 0.2 }
  const panelInitial = reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }
  const panelAnimate = reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }
  const panelExit = reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }
  const panelTransition = { duration: reducedMotion ? 0 : 0.2 }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[45] flex items-start justify-center pt-[12vh] p-4" role="dialog" aria-label="Command palette" aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={fastFade}
            className="absolute inset-0 bg-black/60"
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            initial={panelInitial} animate={panelAnimate} exit={panelExit}
            transition={panelTransition}
            className="relative w-full sm:w-[520px] max-h-[70dvh] flex flex-col rounded-sheet overflow-hidden outline-none"
            style={{ background: tokens.surfaceElevated, border: `1px solid ${tokens.border}` }}
          >
            <div className="flex items-center gap-2.5 px-4 border-b" style={{ borderColor: tokens.border }}>
              <Search size={18} style={{ color: tokens.textMuted }} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-palette-listbox"
                aria-activedescendant={filteredItems[activeIndex] ? `command-palette-item-${filteredItems[activeIndex].id}` : undefined}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={clsx(
                  'w-full bg-transparent py-4 text-base outline-none placeholder:text-white/25',
                )}
                style={{ color: tokens.textPrimary }}
              />
            </div>
            <ul id="command-palette-listbox" role="listbox" className="overflow-y-auto p-2">
              {filteredItems.length === 0 && (
                <li className="px-3 py-6 text-center text-sm" style={{ color: tokens.textMuted }}>No results</li>
              )}
              {filteredItems.map((item, i) => (
                <li key={item.id} role="presentation">
                  <button
                    id={`command-palette-item-${item.id}`}
                    ref={(el) => { itemRefs.current[i] = el }}
                    type="button"
                    role="option"
                    aria-selected={i === activeIndex}
                    onMouseEnter={() => setActiveIndex(i)}
                    onClick={() => {
                      item.onSelect()
                      onClose()
                    }}
                    className={clsx(
                      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                    )}
                    style={{
                      color: tokens.textPrimary,
                      background: i === activeIndex ? tokens.surfaceSubtle : 'transparent',
                    }}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
