'use client'

import { useEffect } from 'react'
import Button from '@/components/ui/Button'

// Root error boundary — catches any render/render-lifecycle error thrown
// below the root layout that no route-local error.tsx already handles.
// `console.error` here is the intended, single integration point for wiring
// in an APM (e.g. Sentry.captureException(error)) later without having to
// hunt down every call site — see Phase 4 audit notes.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[app/error.tsx]', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-fg px-6">
      <div className="max-w-sm w-full text-center space-y-4">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-fg/60">
          We hit an unexpected error. Please try again — if it keeps happening, refresh the page.
        </p>
        <Button onClick={reset} fullWidth>
          Try again
        </Button>
      </div>
    </div>
  )
}
