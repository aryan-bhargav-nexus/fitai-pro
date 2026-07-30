import { createServiceClient } from '@/lib/supabase/server'
import { sendErrorAlertEmail } from '@/lib/resend'

type Severity = 'warning' | 'error' | 'critical'

interface LogOptions {
  severity?: Severity
  context?: Record<string, unknown>
  // Phase 2.5B: set only when the error is genuinely about one member (not
  // every error is — most founding-partner/waitlist/webhook errors have no
  // member at all). Populating this lets a future member-deletion pass find
  // and scope error_logs rows instead of them surviving as unlinked PII —
  // see supabase/phase7-privacy-governance.sql. Prefer this over putting a
  // member's name in `context`.
  memberId?: string
}

/**
 * Records an error to the error_logs table (visible in the super-admin Alerts tab)
 * and, for critical severity, emails the super admin. Never throws — logging must
 * not break the request it is reporting on.
 */
function extractMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  // Supabase/Postgrest errors are plain objects (not Error instances) with
  // their own `.message` — String(error) on one of these silently produces
  // "[object Object]", losing the actual detail. Duck-typed rather than
  // importing PostgrestError, since any error-shaped object benefits.
  if (typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    return (error as { message: string }).message
  }
  return String(error)
}

export async function logError(source: string, error: unknown, opts: LogOptions = {}) {
  const message = extractMessage(error)
  const severity: Severity = opts.severity || 'error'
  const context = opts.context ?? null

  // Always keep a server-side trace.
  console.error(`[${source}]`, message, context || '')

  try {
    const supabase = createServiceClient()
    await supabase.from('error_logs').insert({ source, message, severity, context, member_id: opts.memberId ?? null })
  } catch (e) {
    console.error('[logError] failed to write error_logs row:', e)
  }

  if (severity === 'critical') {
    try {
      await sendErrorAlertEmail(source, message, context)
    } catch (e) {
      console.error('[logError] failed to send alert email:', e)
    }
  }
}
