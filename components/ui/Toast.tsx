'use client'

import { Toaster } from 'react-hot-toast'
import { radius, elevation } from '@/lib/design/primitives'

// react-hot-toast styles must be inline (no Tailwind class hook available
// via its API) — uses the same CSS-var semantic layer the rest of the app's
// theme-aware surfaces do (rgb(var(--color-*))), so toasts follow the
// light/dark theme instead of always rendering dark-on-dark.
export default function ToastProvider() {
  return (
    <Toaster
      position="bottom-right"
      gutter={12}
      toastOptions={{
        duration: 4000,
        style: {
          background: 'rgb(var(--color-surface-elevated))',
          color: 'rgb(var(--color-fg))',
          border: '1px solid rgb(var(--color-border))',
          borderRadius: radius.input,
          fontSize: '14px',
          padding: '14px 18px',
          boxShadow: elevation[3],
        },
        success: {
          iconTheme: { primary: 'rgb(var(--color-success))', secondary: 'rgb(var(--color-surface-elevated))' },
          style: {
            background: 'rgb(var(--color-surface-elevated))',
            border: '1px solid rgb(var(--color-success) / 0.3)',
          },
        },
        error: {
          iconTheme: { primary: 'rgb(var(--color-danger))', secondary: 'rgb(var(--color-surface-elevated))' },
          style: {
            background: 'rgb(var(--color-surface-elevated))',
            border: '1px solid rgb(var(--color-danger) / 0.3)',
          },
        },
      }}
    />
  )
}
