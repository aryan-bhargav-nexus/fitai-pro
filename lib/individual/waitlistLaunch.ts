// Vytal Individual — Phase 6.5 Part 14: pure recipient-selection logic for
// the (unsent) waitlist launch-announcement system. Kept separate from the
// admin route so "who is eligible" can be unit tested without a database.

export interface WaitlistRow {
  id: string
  email: string
  first_name: string
  status: string
  launch_email_sent_at: string | null
  unsubscribed_at: string | null
}

// Excludes: anyone already sent the launch email (idempotency — a retried
// or resumed send run must never double-send), anyone who explicitly
// unsubscribed, and anyone whose waitlist entry is 'declined' (the existing
// status value closest to "not interested").
export function isEligibleForLaunchEmail(row: WaitlistRow): boolean {
  if (row.status === 'declined') return false
  if (row.unsubscribed_at) return false
  if (row.launch_email_sent_at) return false
  return true
}

// A duplicate email address (case-insensitive) is kept only once, so the
// same person is never emailed twice even if they somehow have two rows.
export function dedupeByEmail(rows: WaitlistRow[]): WaitlistRow[] {
  const seen = new Set<string>()
  const out: WaitlistRow[] = []
  for (const row of rows) {
    const key = row.email.toLowerCase().trim()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(row)
  }
  return out
}

export function getEligibleRecipients(rows: WaitlistRow[]): WaitlistRow[] {
  return dedupeByEmail(rows).filter(isEligibleForLaunchEmail)
}
