'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { MOTION_POPOVER } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { Input } from './Input'
import Calendar from './Calendar'

interface DatePickerProps {
  selectedDate?: Date | null
  onSelectDate: (date: Date) => void
  minDate?: Date
  maxDate?: Date
  context?: BrandContext
  placeholder?: string
  className?: string
  /** Format applied to the input's display value. Defaults to en-US "Mon D, YYYY" — no date-formatting library is installed, so this stays a single fixed native `toLocaleDateString` call rather than a configurable format string. */
  formatDate?: (date: Date) => string
}

const defaultFormat = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// Design-system foundation — a text Input that opens Calendar.tsx in a
// popover, structurally following DropdownMenu.tsx's pattern: click-outside
// closes, Escape closes and returns focus to the trigger (here, the input),
// MOTION_POPOVER timing with reduced-motion branching. Opens on click OR
// focus so keyboard users tabbing to the field get the calendar too.
export default function DatePicker({
  selectedDate,
  onSelectDate,
  minDate,
  maxDate,
  context = 'individual',
  placeholder = 'Select a date',
  className,
  formatDate = defaultFormat,
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const tokens = resolveBrandTokens(context)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (!open) return

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        inputRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function handleSelect(date: Date) {
    onSelectDate(date)
    setOpen(false)
    inputRef.current?.focus()
  }

  return (
    <div className="relative inline-block w-full" ref={rootRef}>
      <Input
        ref={inputRef}
        context={context === 'gym' || context === 'individual' ? context : 'individual'}
        readOnly
        value={selectedDate ? formatDate(selectedDate) : ''}
        placeholder={placeholder}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={className}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Choose date"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.98 }}
            transition={reducedMotion ? { duration: 0 } : MOTION_POPOVER}
            className="absolute z-20 mt-2 rounded-card p-3 shadow-elevation-2"
            style={{ background: tokens.surfaceElevated, border: `1px solid ${tokens.border}` }}
          >
            <Calendar
              selectedDate={selectedDate}
              onSelectDate={handleSelect}
              minDate={minDate}
              maxDate={maxDate}
              context={context}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
