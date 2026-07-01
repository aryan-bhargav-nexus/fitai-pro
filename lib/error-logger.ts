import { createServiceClient } from '@/lib/supabase/server'
import { sendErrorAlertEmail } from '@/lib/resend'

type Severity = 'warning' | 'error' | 'critical'

interface LogOptions {
  severity?: Severity
  context?: Record<string, unknown>
}

/**
 * Records an error to the error_logs table (visible in the super-admin Alerts tab)
 * and, for critical severity, emails the super admin. Never throws — logging must
 * not break the request it is reporting on.
 */
export async function logError(source: string, error: unknown, opts: LogOptions = {}) {
  const message = error instanceof Error ? error.message : String(error)
  const severity: Severity = opts.severity || 'error'
  const context = opts.context ?? null

  // Always keep a server-side trace.
  console.error(`[${source}]`, message, context || '')

  try {
    const supabase = createServiceClient()
    await supabase.from('error_logs').insert({ source, message, severity, context })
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
