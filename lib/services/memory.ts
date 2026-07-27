import type { SupabaseClient } from '@supabase/supabase-js'

// Phase 3A — `BLOCKED_KEYWORDS`/`detectLevel3` (Gym's Level-3 safety keyword
// check) and `buildMemberContext` (Gym's ad hoc chat-context string builder)
// were superseded by the shared VYRA engine: safety-keyword detection now
// lives in lib/vyra/safety.ts (a merged superset of this module's original
// list and Individual VYRA's), and context assembly now lives in
// lib/vyra/context.ts (assembleVyraEngineContext/serializeVyraEngineContext),
// consumed by app/api/chat/route.ts. Both were removed here rather than kept
// as unused duplicates once confirmed to have no other callers.

export async function generateMemorySnapshot(
  supabase: SupabaseClient,
  profileId: string,
  snapshotText: string,
): Promise<void> {
  await supabase.from('vytal_memory_snapshots').insert({
    member_id: profileId,
    snapshot_text: snapshotText,
    generated_at: new Date().toISOString(),
  })
}
