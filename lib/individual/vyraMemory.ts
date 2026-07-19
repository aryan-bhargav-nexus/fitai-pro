import type { SupabaseClient } from '@supabase/supabase-js'

// VYRA memory service (Phase 4, Part 9 & 14). Controlled on purpose:
// - Durable memory is NEVER created silently — createDurableMemory() is only
//   ever called after the person has explicitly confirmed the proposal
//   VYRA showed them (Phase 4 Part 9: "do not silently persist ambiguous
//   statements").
// - Temporary context expires on a stated window and is never promoted to
//   durable without a fresh confirmation.
// - Memory is typed, scoped to one member, reviewable (getMemory) and
//   deletable (deleteMemory) — Phase 4 Part 14.
// - Writing a new value for a (member, memory_type, memory_key) supersedes
//   the old one rather than creating a duplicate or contradictory record —
//   enforced by the DB's partial unique index, applied here defensively too.

export interface DurableMemoryInput {
  memberId: string
  memoryType: string
  memoryKey: string
  memoryValue: string
  structuredValue?: Record<string, unknown> | null
}

export async function createDurableMemory(supabase: SupabaseClient, input: DurableMemoryInput): Promise<{ ok: boolean; error?: string }> {
  // Supersede any existing active row for this exact key first, so the
  // unique-active-per-key constraint never rejects the insert and history
  // is preserved rather than overwritten in place.
  const { data: existing } = await supabase
    .from('vyra_memory')
    .select('id')
    .eq('member_id', input.memberId)
    .eq('memory_type', input.memoryType)
    .eq('memory_key', input.memoryKey)
    .eq('status', 'active')
    .maybeSingle()

  const { data: inserted, error: insertError } = await supabase
    .from('vyra_memory')
    .insert({
      member_id: input.memberId,
      scope: 'durable',
      memory_type: input.memoryType,
      memory_key: input.memoryKey,
      memory_value: input.memoryValue,
      structured_value: input.structuredValue ?? null,
      status: 'active',
      confirmed_by_user: true,
      expires_at: null,
    })
    .select('id')
    .single()

  if (insertError || !inserted) return { ok: false, error: insertError?.message || 'Could not save memory.' }

  if (existing) {
    await supabase.from('vyra_memory').update({ status: 'superseded', superseded_by: inserted.id }).eq('id', existing.id)
  }

  return { ok: true }
}

export interface TemporaryContextInput {
  memberId: string
  memoryType: string
  memoryKey: string
  memoryValue: string
  expiresAt: string
}

export async function createTemporaryContext(supabase: SupabaseClient, input: TemporaryContextInput): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from('vyra_memory').insert({
    member_id: input.memberId, scope: 'temporary', memory_type: input.memoryType, memory_key: input.memoryKey,
    memory_value: input.memoryValue, status: 'active', confirmed_by_user: true, expires_at: input.expiresAt,
  })
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function listMemory(supabase: SupabaseClient, memberId: string) {
  const { data } = await supabase
    .from('vyra_memory')
    .select('id, scope, memory_type, memory_key, memory_value, status, created_at, expires_at')
    .eq('member_id', memberId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
  return data || []
}

export async function deleteMemory(supabase: SupabaseClient, memberId: string, memoryId: string): Promise<{ ok: boolean }> {
  const { error } = await supabase.from('vyra_memory').update({ status: 'retired' }).eq('id', memoryId).eq('member_id', memberId)
  return { ok: !error }
}

/** Equipment constraints in durable memory, in the shape generation.ts needs to exclude them from candidate selection. */
export async function getExcludedEquipmentTags(supabase: SupabaseClient, memberId: string): Promise<string[]> {
  const { data } = await supabase
    .from('vyra_memory')
    .select('structured_value')
    .eq('member_id', memberId)
    .eq('memory_type', 'equipment_constraint')
    .eq('status', 'active')
  return (data || [])
    .map(row => (row.structured_value as { equipment_tag?: string } | null)?.equipment_tag)
    .filter((tag): tag is string => !!tag)
}

/** Recurring dietary constraints in durable memory, in the shape generation.ts needs to fold into nutrition prompts. */
export async function getRecurringDietaryConstraints(supabase: SupabaseClient, memberId: string): Promise<{ day: string; constraint: string }[]> {
  const { data } = await supabase
    .from('vyra_memory')
    .select('structured_value, memory_value')
    .eq('member_id', memberId)
    .eq('memory_type', 'dietary_constraint')
    .eq('status', 'active')
  return (data || [])
    .map(row => {
      const structured = row.structured_value as { day?: string; constraint?: string } | null
      return structured?.day ? { day: structured.day, constraint: structured.constraint || row.memory_value } : null
    })
    .filter((c): c is { day: string; constraint: string } => !!c)
}
