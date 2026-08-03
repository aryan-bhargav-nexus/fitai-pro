'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { neutral } from '@/lib/design/primitives'

interface CalendarProps {
  selectedDate?: Date | null
  onSelectDate: (date: Date) => void
  minDate?: Date
  maxDate?: Date
  context?: BrandContext
  className?: string
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function isDisabled(day: Date, minDate?: Date, maxDate?: Date): boolean {
  if (minDate && day < startOfDay(minDate)) return true
  if (maxDate && day > startOfDay(maxDate)) return true
  return false
}

// Native-Date-arithmetic month grid: `new Date(year, month, 0)` rolls back
// to the last day of the *previous* month, which is exactly "days in this
// month" — no date library needed for a single-month view.
function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function buildGrid(viewYear: number, viewMonth: number): Date[] {
  const firstOfMonth = new Date(viewYear, viewMonth, 1)
  const leadingBlanks = firstOfMonth.getDay() // 0 (Sun) - 6 (Sat)
  const totalDays = daysInMonth(viewYear, viewMonth)
  const cells: Date[] = []

  // Leading days from the previous month, to fill the first week.
  const prevMonthDays = daysInMonth(viewYear, viewMonth - 1)
  for (let i = leadingBlanks - 1; i >= 0; i--) {
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear
    cells.push(new Date(prevYear, prevMonth, prevMonthDays - i))
  }
  // Days in the current month.
  for (let d = 1; d <= totalDays; d++) {
    cells.push(new Date(viewYear, viewMonth, d))
  }
  // Trailing days from the next month, padded to a full 6-row grid (42 cells).
  const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1
  const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear
  let trailing = 1
  while (cells.length < 42) {
    cells.push(new Date(nextYear, nextMonth, trailing))
    trailing++
  }
  return cells
}

const MONTH_LABEL_FORMAT: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }

// Design-system foundation — single-month date grid following the WAI-ARIA
// APG "Date Picker Dialog" grid pattern: role="grid" of role="gridcell"
// buttons, one row per week, roving tabindex (only the focused/selected day
// is tabbable; ArrowLeft/Right/Up/Down/Home/End/PageUp/PageDown move focus
// exactly per the spec). Built entirely on native `Date` arithmetic — no
// date library is installed, and this deliberately stays single-month
// rather than attempting a multi-month or locale-formatting library.
export default function Calendar({ selectedDate, onSelectDate, minDate, maxDate, context = 'individual', className }: CalendarProps) {
  const tokens = resolveBrandTokens(context)
  const today = startOfDay(new Date())
  const initial = selectedDate ?? today
  const [viewYear, setViewYear] = useState(initial.getFullYear())
  const [viewMonth, setViewMonth] = useState(initial.getMonth())
  const [focusedDate, setFocusedDate] = useState<Date>(startOfDay(selectedDate ?? today))
  const gridRef = useRef<HTMLDivElement>(null)
  const shouldFocusRef = useRef(false)

  const cells = buildGrid(viewYear, viewMonth)

  useEffect(() => {
    if (!shouldFocusRef.current) return
    shouldFocusRef.current = false
    const key = focusedDate.toDateString()
    const el = gridRef.current?.querySelector<HTMLButtonElement>(`[data-daykey="${key}"]`)
    el?.focus()
  }, [focusedDate, viewYear, viewMonth])

  function goToMonth(offset: number) {
    const next = new Date(viewYear, viewMonth + offset, 1)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  function moveFocus(days: number) {
    const next = new Date(focusedDate)
    next.setDate(next.getDate() + days)
    if (next.getMonth() !== viewMonth || next.getFullYear() !== viewYear) {
      setViewYear(next.getFullYear())
      setViewMonth(next.getMonth())
    }
    setFocusedDate(next)
    shouldFocusRef.current = true
  }

  function onKeyDown(e: React.KeyboardEvent) {
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault()
        moveFocus(-1)
        break
      case 'ArrowRight':
        e.preventDefault()
        moveFocus(1)
        break
      case 'ArrowUp':
        e.preventDefault()
        moveFocus(-7)
        break
      case 'ArrowDown':
        e.preventDefault()
        moveFocus(7)
        break
      case 'Home': {
        e.preventDefault()
        const d = new Date(focusedDate)
        d.setDate(d.getDate() - d.getDay())
        setFocusedDate(d)
        shouldFocusRef.current = true
        break
      }
      case 'End': {
        e.preventDefault()
        const d = new Date(focusedDate)
        d.setDate(d.getDate() + (6 - d.getDay()))
        setFocusedDate(d)
        shouldFocusRef.current = true
        break
      }
      case 'PageUp':
        e.preventDefault()
        moveFocus(-daysInMonth(viewYear, viewMonth === 0 ? 11 : viewMonth - 1))
        break
      case 'PageDown':
        e.preventDefault()
        moveFocus(daysInMonth(viewYear, viewMonth))
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        if (!isDisabled(focusedDate, minDate, maxDate)) onSelectDate(focusedDate)
        break
    }
  }

  const navBtn = 'inline-flex items-center justify-center h-8 w-8 rounded-input transition-colors hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40'

  return (
    <div className={clsx('w-[280px] select-none', className)} style={{ color: tokens.textPrimary }}>
      <div className="flex items-center justify-between mb-3">
        <button type="button" className={navBtn} style={{ color: tokens.textSecondary }} onClick={() => goToMonth(-1)} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <span className="text-sm font-semibold" aria-live="polite">
          {new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', MONTH_LABEL_FORMAT)}
        </span>
        <button type="button" className={navBtn} style={{ color: tokens.textSecondary }} onClick={() => goToMonth(1)} aria-label="Next month">
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1" aria-hidden="true">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="h-8 flex items-center justify-center text-xs font-semibold" style={{ color: tokens.textMuted }}>
            {label}
          </div>
        ))}
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-label={new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', MONTH_LABEL_FORMAT)}
        className="grid grid-cols-7"
        onKeyDown={onKeyDown}
      >
        {cells.map((day, i) => {
          const inCurrentMonth = day.getMonth() === viewMonth
          const disabled = isDisabled(day, minDate, maxDate)
          const isSelected = !!selectedDate && isSameDay(day, selectedDate)
          const isToday = isSameDay(day, today)
          const isFocusable = isSameDay(day, focusedDate)

          return (
            <div key={i} role="presentation" className="h-9 flex items-center justify-center">
              <button
                type="button"
                role="gridcell"
                data-daykey={day.toDateString()}
                tabIndex={isFocusable ? 0 : -1}
                aria-selected={isSelected || undefined}
                aria-current={isToday ? 'date' : undefined}
                disabled={disabled}
                onClick={() => {
                  setFocusedDate(day)
                  if (day.getMonth() !== viewMonth || day.getFullYear() !== viewYear) {
                    setViewYear(day.getFullYear())
                    setViewMonth(day.getMonth())
                  }
                  onSelectDate(day)
                }}
                onFocus={() => setFocusedDate(day)}
                className={clsx(
                  'h-8 w-8 rounded-full text-sm font-medium transition-colors disabled:opacity-30 disabled:pointer-events-none',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                  !inCurrentMonth && 'opacity-40',
                )}
                style={{
                  background: isSelected ? tokens.accentGradient : 'transparent',
                  color: isSelected ? neutral[0] : tokens.textPrimary,
                  border: isToday && !isSelected ? `1px solid ${tokens.accent}` : '1px solid transparent',
                }}
              >
                {day.getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
