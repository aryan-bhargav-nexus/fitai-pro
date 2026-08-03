'use client'

import { Moon, Sun } from 'lucide-react'
import { useThemeMode } from '@/lib/design/ThemeProvider'

// Vytal OS Phase 0 — the one place a user can actually flip the light/dark
// CSS-var theme (see app/globals.css, lib/design/ThemeProvider.tsx). Kept
// as a single self-contained control, not wired into global nav, so this
// phase doesn't touch existing navigation/layout structure.
export default function ThemeToggle() {
  const { theme, toggleTheme } = useThemeMode()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={!isDark}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      onClick={toggleTheme}
      className="inline-flex items-center gap-2 rounded-input bg-fg/5 px-4 py-2 text-xs font-semibold text-fg-secondary transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      {isDark ? <Moon size={14} /> : <Sun size={14} />}
      {isDark ? 'Dark' : 'Light'}
    </button>
  )
}
