import { describe, it, expect } from 'vitest'
import { isEligibleForLaunchEmail, dedupeByEmail, getEligibleRecipients, type WaitlistRow } from '@/lib/individual/waitlistLaunch'

function row(overrides: Partial<WaitlistRow> = {}): WaitlistRow {
  return {
    id: 'r1', email: 'person@example.com', first_name: 'Person', status: 'waiting',
    launch_email_sent_at: null, unsubscribed_at: null,
    ...overrides,
  }
}

describe('isEligibleForLaunchEmail', () => {
  it('is eligible by default (waiting, never sent, not unsubscribed)', () => {
    expect(isEligibleForLaunchEmail(row())).toBe(true)
  })

  it('excludes anyone already sent the launch email — idempotent, never resent', () => {
    expect(isEligibleForLaunchEmail(row({ launch_email_sent_at: '2026-01-01T00:00:00Z' }))).toBe(false)
  })

  it('excludes anyone who unsubscribed', () => {
    expect(isEligibleForLaunchEmail(row({ unsubscribed_at: '2026-01-01T00:00:00Z' }))).toBe(false)
  })

  it('excludes a declined waitlist entry', () => {
    expect(isEligibleForLaunchEmail(row({ status: 'declined' }))).toBe(false)
  })

  it('includes invited/converted entries — declining is the only status that opts out', () => {
    expect(isEligibleForLaunchEmail(row({ status: 'invited' }))).toBe(true)
    expect(isEligibleForLaunchEmail(row({ status: 'converted' }))).toBe(true)
  })
})

describe('dedupeByEmail', () => {
  it('keeps only one row per email, case-insensitively', () => {
    const rows = [
      row({ id: 'a', email: 'Person@Example.com' }),
      row({ id: 'b', email: 'person@example.com' }),
      row({ id: 'c', email: 'other@example.com' }),
    ]
    const result = dedupeByEmail(rows)
    expect(result).toHaveLength(2)
    expect(result.map(r => r.id)).toEqual(['a', 'c'])
  })
})

describe('getEligibleRecipients — combined dedup + eligibility', () => {
  it('a duplicate entry that already received the email is fully excluded, not partially', () => {
    const rows = [
      row({ id: 'a', email: 'dup@example.com', launch_email_sent_at: '2026-01-01T00:00:00Z' }),
      row({ id: 'b', email: 'dup@example.com', launch_email_sent_at: null }), // same person, second stale row
      row({ id: 'c', email: 'fresh@example.com' }),
    ]
    // dedupe keeps the FIRST occurrence (id 'a'), which is already sent -> excluded.
    const result = getEligibleRecipients(rows)
    expect(result.map(r => r.id)).toEqual(['c'])
  })

  it('a re-run after a partial send only re-attempts the still-unsent recipients', () => {
    const rows = [
      row({ id: 'a', email: 'sent@example.com', launch_email_sent_at: '2026-01-01T00:00:00Z' }),
      row({ id: 'b', email: 'unsent@example.com', launch_email_sent_at: null }),
    ]
    const result = getEligibleRecipients(rows)
    expect(result.map(r => r.id)).toEqual(['b'])
  })
})
