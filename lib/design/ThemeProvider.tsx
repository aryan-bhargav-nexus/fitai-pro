'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

// Vytal OS Phase 0 — the single toggle for the CSS-var theme layer defined
// in app/globals.css (`:root` / `:root[data-theme='light']`). Deliberately
// not next-themes (not an existing dependency): this is a small, self-
// contained need (one attribute, one localStorage key) that doesn't
// justify a new package. Defaults to 'dark' — the app's existing look —
// never the OS preference, so nothing changes for anyone until they
// explicitly opt into light mode via ThemeToggle.
export type ThemeMode = 'dark' | 'light'

const STORAGE_KEY = 'vytal-theme'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('dark')

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') setThemeState(stored)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  function setTheme(next: ThemeMode) {
    setThemeState(next)
    window.localStorage.setItem(STORAGE_KEY, next)
  }

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useThemeMode(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useThemeMode must be used within ThemeProvider')
  return ctx
}
