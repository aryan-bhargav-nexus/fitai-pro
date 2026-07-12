import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'

// Founder-approved target: AI chat retention = 12 months. This module only
// touches chat_messages — never plans, check-ins, member_events, member_state,
// or any other table. No other Phase 2.5B retention decision has been made
// (see docs/privacy/ for what remains pending founder/legal review).

export const CHAT_RETENTION_MONTHS = 12
const BATCH_SIZE = 500
const MAX_BATCHES = 200 // safety cap: 100,000 rows/run — re-run the job rather than loop forever

export function retentionCutoffIso(now: Date = new Date(), months: number = CHAT_RETENTION_MONTHS): string {
  const cutoff = new Date(now)
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months)
  return cutoff.toISOString()
}

export type PurgeResult = { ok: true; deletedCount: number; cutoff: string } | { ok: false; error: string }

/**
 * Deletes chat_messages older than the retention cutoff, in bounded batches
 * (never one unbounded DELETE across a potentially large table). Idempotent
 * and safe to re-run — a second run simply finds nothing left to delete.
 *
 * IMPORTANT: this function existing does not mean retention is enforced.
 * Nothing in this repository invokes it on a schedule — see
 * app/api/cron/chat-retention/route.ts and its own header comment for the
 * exact (currently unmet, same as the pre-existing /api/inactivity-check
 * route) deployment requirement.
 */
export async function purgeOldChatMessages(
  supabase: SupabaseClient,
  months: number = CHAT_RETENTION_MONTHS,
  now: Date = new Date(),
): Promise<PurgeResult> {
  const cutoff = retentionCutoffIso(now, months)
  let deletedCount = 0

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const { data: idsToDelete, error: selectError } = await supabase
      .from('chat_messages')
      .select('id')
      .lt('created_at', cutoff)
      .limit(BATCH_SIZE)

    if (selectError) {
      await logError('retention:chat', selectError.message, { severity: 'error', context: { cutoff, deletedCount } })
      return { ok: false, error: selectError.message }
    }
    if (!idsToDelete || idsToDelete.length === 0) break

    const ids = idsToDelete.map((r: { id: string }) => r.id)
    const { error: deleteError } = await supabase.from('chat_messages').delete().in('id', ids)
    if (deleteError) {
      await logError('retention:chat', deleteError.message, { severity: 'error', context: { cutoff, deletedCount, batchSize: ids.length } })
      return { ok: false, error: deleteError.message }
    }
    deletedCount += ids.length

    if (ids.length < BATCH_SIZE) break // last batch was partial — nothing left
  }

  return { ok: true, deletedCount, cutoff }
}
