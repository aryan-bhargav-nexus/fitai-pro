'use client'

import { useEffect } from 'react'

// Catches errors thrown by the root layout itself (app/layout.tsx) — the one
// case app/error.tsx cannot handle, because that boundary lives *inside* the
// layout it would need to replace. Must render its own <html>/<body> since
// it replaces the entire tree, including the layout that provides globals.css
// and the font/theme providers, so this intentionally uses inline styles
// rather than Tailwind classes that may not be loaded when this renders.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[app/global-error.tsx]', error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a0a0a',
          color: '#fafafa',
          fontFamily: 'system-ui, sans-serif',
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: 384, width: '100%', textAlign: 'center' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, opacity: 0.6, marginBottom: 20 }}>
            We hit an unexpected error loading the app. Please try again.
          </p>
          <button
            onClick={reset}
            style={{
              width: '100%',
              minHeight: 48,
              borderRadius: 12,
              background: '#fafafa',
              color: '#0a0a0a',
              fontWeight: 600,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
