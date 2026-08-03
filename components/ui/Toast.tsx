'use client'

import { Toaster } from 'react-hot-toast'
import { neutral, blue, red, radius, elevation } from '@/lib/design/primitives'

// react-hot-toast styles must be inline (no Tailwind class hook available
// via its API), so this reaches for the primitive scale directly rather
// than the CSS-var semantic layer — toasts are dark-surface-on-dark-page
// regardless of theme today (matches its pre-existing look; see chat report
// on this as a known light-theme follow-up).
export default function ToastProvider() {
  return (
    <Toaster
      position="bottom-right"
      gutter={12}
      toastOptions={{
        duration: 4000,
        style: {
          background: neutral[100],
          color: neutral[1000],
          border: `1px solid ${neutral[200]}`,
          borderRadius: radius.input,
          fontSize: '14px',
          padding: '14px 18px',
          boxShadow: elevation[3],
        },
        success: {
          iconTheme: { primary: blue[500], secondary: neutral[0] },
          style: {
            background: neutral[100],
            border: `1px solid ${blue[500]}4d`,
          },
        },
        error: {
          iconTheme: { primary: red[500], secondary: neutral[0] },
          style: {
            background: neutral[100],
            border: `1px solid ${red[500]}4d`,
          },
        },
      }}
    />
  )
}
