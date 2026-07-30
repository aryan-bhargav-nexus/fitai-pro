import { NextResponse } from 'next/server'
import { logError } from '@/lib/error-logger'

type Severity = 'warning' | 'error' | 'critical'

// Session 3 — the same user-safe error-mapping discipline app/api/workouts/
// _lib.ts already applies to its typed service-layer errors, generalized for
// routes that don't have a typed error-code service layer (upload-inbody,
// extract-inbody, complete-profile, generate-plans, create-member,
// create-trainer, and similar onboarding/mutation routes): the caller never
// sees a raw Postgres/driver error (column names, constraint names, SQL
// fragments), but the real error is still preserved server-side via
// logError for debugging. `fallback` should be a plain, specific,
// actionable message for what this particular call was doing — never a
// single shared generic string for every route, which would erase useful
// distinctions (validation vs. rate-limit vs. transient failure) that
// callers should keep surfacing with their own earlier, specific responses.
export function safeErrorResponse(
  source: string,
  err: unknown,
  fallback: string,
  opts: { status?: number; severity?: Severity; memberId?: string } = {},
) {
  logError(source, err, { severity: opts.severity ?? 'error', memberId: opts.memberId }).catch(() => {})
  return NextResponse.json({ error: fallback }, { status: opts.status ?? 500 })
}
