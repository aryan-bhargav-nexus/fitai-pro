import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import { emitMemberEvent } from './events'
import type { MemoryCandidate, MemoryRow, MemoryStatus, MemoryType, ConfidenceLevel, ReconcileOutcome } from '@/lib/memory/types'
import { validateMemoryCandidate } from '@/lib/memory/validate'
import {
  determineMemoryAction, calculateMemoryConfidence, determineMemoryLifecycle, isDueForStalenessDecay,
} from '@/lib/memory/logic'
import { getMemoryDefinition, type MemoryKeyDefinition } from '@/lib/memory/registry'
import { generateProfileMemoryCandidates, type ProfileForMemory } from '@/lib/memory/generators/profileGenerator'
import { generateSignalMemoryCandidates, type ActiveSignalForMemory } from '@/lib/memory/generators/signalGenerator'
import {
  CONFIDENCE_INITIAL_PATTERN, CONFIDENCE_INITIAL_PROFILE_FACT,
  CONFIDENCE_REINFORCE_DELTA, CONFIDENCE_CONTRADICT_DELTA, CONFIDENCE_STALENESS_DELTA, confidenceLevel,
} from '@/lib/memory/config'

// member_memories is derived, evidence-backed knowledge — never a source of
// truth (docs/privacy/memory-contract.md rule 12). This service performs
// zero Gemini/AI calls; every decision is a deterministic function of
// already-validated profile fields and already-active member_signals rows.

const outcomeKeyOf = (memoryType: string, memoryKey: string) => `${memoryType}:${memoryKey}`

async function writeEvidence(supabase: SupabaseClient, memory: MemoryRow, candidate: MemoryCandidate): Promise<boolean> {
  const { error } = await supabase.from('member_memory_evidence').insert({
    memory_id: memory.id,
    member_id: candidate.memberId,
    gym_id: candidate.gymId,
    source_type: candidate.sourceType,
    source_id: candidate.sourceId,
    evidence_type: candidate.evidenceType,
    observed_value: candidate.observedValue,
    observed_at: candidate.observedAt,
  })
  if (error && error.code !== '23505') {
    await logError('memory:evidence', error.message, { severity: 'warning', memberId: candidate.memberId, context: { memoryId: memory.id } })
    return false
  }
  return !error // true = newly written, false = 23505 (already existed)
}

async function applyConfidenceDelta(
  supabase: SupabaseClient,
  row: MemoryRow,
  delta: number,
  extra: Record<string, unknown> = {},
): Promise<{ row: MemoryRow; transitioned: boolean }> {
  const newScore = calculateMemoryConfidence(row.confidence_score, delta)
  const newStatus = determineMemoryLifecycle(row.status, newScore)
  const { data: updated, error } = await supabase
    .from('member_memories')
    .update({ confidence_score: newScore, status: newStatus, ...extra })
    .eq('id', row.id)
    .select()
    .single()

  if (error || !updated) {
    await logError('memory:confidence-update', error?.message || 'update returned no row', { severity: 'warning', memberId: row.member_id, context: { memoryId: row.id } })
    return { row, transitioned: false }
  }

  const updatedRow = updated as MemoryRow
  const transitioned = updatedRow.status !== row.status
  if (transitioned && (updatedRow.status === 'weakened' || updatedRow.status === 'retired')) {
    const now = new Date().toISOString()
    const eventType = updatedRow.status === 'retired' ? 'memory.retired' : 'memory.weakened'
    const emitResult = await emitMemberEvent(supabase, {
      eventType,
      memberId: row.member_id,
      gymId: row.gym_id,
      payload: { memory_id: row.id, memory_type: row.memory_type, memory_key: row.memory_key },
      actorType: 'system',
      actorId: null,
      source: 'memory-evaluation',
      idempotencyKey: eventType === 'memory.weakened' ? `memory.weakened:${row.id}:${now}` : undefined,
    })
    if (!emitResult.ok) await logError('memory:lifecycle-event', emitResult.error, { severity: 'warning', memberId: row.member_id, context: { memoryId: row.id } })
  }
  return { row: updatedRow, transitioned }
}

async function insertNewActiveMemory(supabase: SupabaseClient, candidate: MemoryCandidate, initialConfidence: number) {
  return supabase
    .from('member_memories')
    .insert({
      gym_id: candidate.gymId,
      member_id: candidate.memberId,
      memory_type: candidate.memoryType,
      memory_key: candidate.memoryKey,
      memory_value: candidate.value,
      normalized_value: candidate.normalizedValue,
      status: 'active',
      confidence_score: initialConfidence,
      reinforcement_count: 1,
      contradiction_count: 0,
      first_observed_at: candidate.observedAt,
      last_observed_at: candidate.observedAt,
    })
    .select()
    .single()
}

async function reinforceExisting(
  supabase: SupabaseClient,
  candidate: MemoryCandidate,
  existing: MemoryRow,
  currentByKey: Map<string, MemoryRow>,
  outcomes: Record<string, ReconcileOutcome>,
  outcomeKey: string,
): Promise<void> {
  const wroteNewEvidence = await writeEvidence(supabase, existing, candidate)
  if (!wroteNewEvidence) {
    // Defends against a race between the caller's earlier evidence check and
    // this write — reaching here means someone else recorded the exact same
    // evidence a moment ago. No confidence inflation, matching Part 18.
    outcomes[outcomeKey] = 'ignored'
    return
  }

  const newScore = calculateMemoryConfidence(existing.confidence_score, CONFIDENCE_REINFORCE_DELTA)
  const newStatus = determineMemoryLifecycle(existing.status, newScore)
  const candidateMs = new Date(candidate.observedAt).getTime()
  const existingMs = new Date(existing.last_observed_at).getTime()

  const { data: updated, error } = await supabase
    .from('member_memories')
    .update({
      confidence_score: newScore,
      status: newStatus,
      reinforcement_count: existing.reinforcement_count + 1,
      last_observed_at: candidateMs > existingMs ? candidate.observedAt : existing.last_observed_at,
    })
    .eq('id', existing.id)
    .select()
    .single()

  if (error || !updated) {
    await logError('memory:reinforce', error?.message || 'update returned no row', { severity: 'warning', memberId: candidate.memberId, context: { memoryId: existing.id } })
    outcomes[outcomeKey] = 'rejected'
    return
  }

  const row = updated as MemoryRow
  currentByKey.set(outcomeKey, row)

  const now = new Date().toISOString()
  const emitResult = await emitMemberEvent(supabase, {
    eventType: 'memory.reinforced',
    memberId: candidate.memberId,
    gymId: candidate.gymId,
    payload: { memory_id: row.id, memory_type: row.memory_type, memory_key: row.memory_key },
    actorType: 'system',
    actorId: null,
    source: 'memory-evaluation',
    idempotencyKey: `memory.reinforced:${row.id}:${now}`,
  })
  if (!emitResult.ok) await logError('memory:reinforce-event', emitResult.error, { severity: 'warning', memberId: candidate.memberId })

  outcomes[outcomeKey] = 'reinforced'
}

/**
 * Applies the contradiction consequence of genuinely new evidence for a
 * memory key to any registered opposing key's CURRENT memory. Called after
 * both 'create' and 'reinforce' — but never after 'ignore' (idempotent
 * reprocessing of the exact same source is not new evidence and must not
 * re-contradict anything). Bounded in practice: a new contradiction only
 * fires when a genuinely new underlying signal instance appears, and Phase
 * 3's own signal lifecycle already requires the previous instance to
 * resolve first — this is an ongoing tug-of-war between two real,
 * conflicting patterns, not unbounded churn.
 */
async function applyContradictionsToOpposing(
  supabase: SupabaseClient,
  def: MemoryKeyDefinition,
  currentByKey: Map<string, MemoryRow>,
  outcomes: Record<string, ReconcileOutcome>,
): Promise<void> {
  for (const opposingKey of def.opposingKeys) {
    const opposingOutcomeKey = outcomeKeyOf(def.memoryType, opposingKey)
    const opposingRow = currentByKey.get(opposingOutcomeKey)
    if (!opposingRow) continue

    const { row: updatedRow } = await applyConfidenceDelta(supabase, opposingRow, CONFIDENCE_CONTRADICT_DELTA, {
      contradiction_count: opposingRow.contradiction_count + 1,
    })
    currentByKey.set(opposingOutcomeKey, updatedRow)
    outcomes[opposingOutcomeKey] = updatedRow.status === 'retired' ? 'retired' : 'contradicted'
  }
}

async function reconcileCandidate(
  supabase: SupabaseClient,
  candidate: MemoryCandidate,
  currentByKey: Map<string, MemoryRow>,
  outcomes: Record<string, ReconcileOutcome>,
): Promise<void> {
  const outcomeKey = outcomeKeyOf(candidate.memoryType, candidate.memoryKey)

  const validation = validateMemoryCandidate(candidate)
  if (!validation.valid) {
    await logError('memory:validate', validation.reason || 'invalid candidate', { severity: 'warning', memberId: candidate.memberId, context: { memoryType: candidate.memoryType, memoryKey: candidate.memoryKey } })
    outcomes[outcomeKey] = 'rejected'
    return
  }
  const def = getMemoryDefinition(candidate.memoryType, candidate.memoryKey)
  if (!def) {
    outcomes[outcomeKey] = 'rejected'
    return
  }

  const existing = currentByKey.get(outcomeKey) ?? null

  let hasExistingEvidence = false
  if (existing) {
    const { data: evidenceRow } = await supabase
      .from('member_memory_evidence')
      .select('id')
      .eq('memory_id', existing.id)
      .eq('source_type', candidate.sourceType)
      .eq('source_id', candidate.sourceId)
      .eq('evidence_type', candidate.evidenceType)
      .maybeSingle()
    hasExistingEvidence = !!evidenceRow
  }

  const action = determineMemoryAction({
    existingNormalizedValue: existing?.normalized_value ?? null,
    candidateNormalizedValue: candidate.normalizedValue,
    hasExistingEvidenceForThisSource: hasExistingEvidence,
    supersedable: def.supersedable,
  })

  if (action === 'ignore') {
    outcomes[outcomeKey] = 'ignored'
    return
  }

  if (action === 'reinforce' && existing) {
    await reinforceExisting(supabase, candidate, existing, currentByKey, outcomes, outcomeKey)
    if (outcomes[outcomeKey] === 'reinforced') await applyContradictionsToOpposing(supabase, def, currentByKey, outcomes)
    return
  }

  if (action === 'create') {
    const initialConfidence = candidate.sourceType === 'profile' ? CONFIDENCE_INITIAL_PROFILE_FACT : CONFIDENCE_INITIAL_PATTERN
    const { data: created, error } = await insertNewActiveMemory(supabase, candidate, initialConfidence)

    if (error || !created) {
      if (error?.code === '23505') {
        // Lost a race with a concurrent evaluation that created this memory
        // a moment ago — reconcile onto the winner instead of erroring.
        const { data: raced } = await supabase
          .from('member_memories').select('*')
          .eq('member_id', candidate.memberId).eq('memory_type', candidate.memoryType).eq('memory_key', candidate.memoryKey)
          .in('status', ['active', 'weakened']).maybeSingle()
        if (raced) {
          currentByKey.set(outcomeKey, raced as MemoryRow)
          await reinforceExisting(supabase, candidate, raced as MemoryRow, currentByKey, outcomes, outcomeKey)
          return
        }
      }
      await logError('memory:create', error?.message || 'insert returned no row', { severity: 'error', memberId: candidate.memberId, context: { memoryType: candidate.memoryType, memoryKey: candidate.memoryKey } })
      outcomes[outcomeKey] = 'rejected'
      return
    }

    const row = created as MemoryRow
    currentByKey.set(outcomeKey, row)
    await writeEvidence(supabase, row, candidate)

    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'memory.created',
      memberId: candidate.memberId,
      gymId: candidate.gymId,
      payload: { memory_id: row.id, memory_type: row.memory_type, memory_key: row.memory_key },
      actorType: 'system',
      actorId: null,
      source: 'memory-evaluation',
    })
    if (!emitResult.ok) await logError('memory:create-event', emitResult.error, { severity: 'warning', memberId: candidate.memberId })

    outcomes[outcomeKey] = 'created'
    await applyContradictionsToOpposing(supabase, def, currentByKey, outcomes)
    return
  }

  if (action === 'supersede' && existing) {
    const now = new Date().toISOString()
    // Supersede the OLD row FIRST — inserting the new 'active' row for the
    // same key while the old one is still active/weakened would collide
    // with member_memories_one_current_per_key.
    const { error: supersedeError } = await supabase
      .from('member_memories')
      .update({ status: 'superseded', superseded_at: now })
      .eq('id', existing.id)
    if (supersedeError) {
      await logError('memory:supersede', supersedeError.message, { severity: 'error', memberId: candidate.memberId, context: { memoryId: existing.id } })
      outcomes[outcomeKey] = 'rejected'
      return
    }

    const { data: created, error: createError } = await insertNewActiveMemory(supabase, candidate, CONFIDENCE_INITIAL_PROFILE_FACT)
    if (createError || !created) {
      if (createError?.code === '23505') {
        const { data: raced } = await supabase
          .from('member_memories').select('*')
          .eq('member_id', candidate.memberId).eq('memory_type', candidate.memoryType).eq('memory_key', candidate.memoryKey)
          .in('status', ['active', 'weakened']).maybeSingle()
        if (raced) { currentByKey.set(outcomeKey, raced as MemoryRow); outcomes[outcomeKey] = 'superseded'; return }
      }
      await logError('memory:supersede-create', createError?.message || 'insert returned no row', { severity: 'error', memberId: candidate.memberId, context: { memoryType: candidate.memoryType, memoryKey: candidate.memoryKey } })
      outcomes[outcomeKey] = 'rejected'
      return
    }

    const newRow = created as MemoryRow
    await supabase.from('member_memories').update({ superseded_by: newRow.id }).eq('id', existing.id)
    await writeEvidence(supabase, newRow, candidate)
    currentByKey.set(outcomeKey, newRow)

    const supersedeEmit = await emitMemberEvent(supabase, {
      eventType: 'memory.superseded',
      memberId: candidate.memberId,
      gymId: candidate.gymId,
      payload: { memory_id: existing.id, memory_type: existing.memory_type, memory_key: existing.memory_key },
      actorType: 'system', actorId: null, source: 'memory-evaluation',
    })
    if (!supersedeEmit.ok) await logError('memory:supersede-event', supersedeEmit.error, { severity: 'warning', memberId: candidate.memberId })

    const createdEmit = await emitMemberEvent(supabase, {
      eventType: 'memory.created',
      memberId: candidate.memberId,
      gymId: candidate.gymId,
      payload: { memory_id: newRow.id, memory_type: newRow.memory_type, memory_key: newRow.memory_key },
      actorType: 'system', actorId: null, source: 'memory-evaluation',
    })
    if (!createdEmit.ok) await logError('memory:supersede-create-event', createdEmit.error, { severity: 'warning', memberId: candidate.memberId })

    outcomes[outcomeKey] = 'superseded'
  }
}

export interface EvaluateMemoryResult {
  ok: boolean
  outcomes: Record<string, ReconcileOutcome>
}

/**
 * Evaluates every Phase 5A memory source for one member: applies staleness
 * decay to existing current memories, generates candidates from the
 * member's profile and active signals, and reconciles each. Two shared
 * queries regardless of how many memory keys end up touched — no N+1.
 */
export async function evaluateMemberMemories(supabase: SupabaseClient, memberId: string): Promise<EvaluateMemoryResult> {
  const { data: profileRow, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, gym_id, primary_goal, days_available, available_equipment, dietary_preference')
    .eq('id', memberId)
    .maybeSingle()

  if (profileError || !profileRow) {
    await logError('memory:evaluate', 'Member profile not found', { severity: 'warning', memberId })
    return { ok: false, outcomes: {} }
  }
  if (profileRow.role !== 'member') {
    // Same scoping decision as member_state/member_signals.
    return { ok: true, outcomes: {} }
  }

  const [existingRes, activeSignalsRes] = await Promise.all([
    supabase.from('member_memories').select('*').eq('member_id', memberId).in('status', ['active', 'weakened']),
    supabase.from('member_signals').select('id, member_id, gym_id, signal_type, severity, last_detected_at').eq('member_id', memberId).eq('status', 'active'),
  ])

  const currentByKey = new Map<string, MemoryRow>()
  for (const row of (existingRes.data as MemoryRow[] | null) ?? []) {
    currentByKey.set(outcomeKeyOf(row.memory_type, row.memory_key), row)
  }

  const outcomes: Record<string, ReconcileOutcome> = {}
  const now = new Date()

  // 1. Staleness pass over existing current memories (Part 31) — never a
  // background job, reconciled here at evaluation time only.
  for (const row of Array.from(currentByKey.values())) {
    if (!isDueForStalenessDecay({ memoryType: row.memory_type as MemoryType, lastObservedAt: row.last_observed_at, updatedAt: row.updated_at, now })) continue
    const { row: decayedRow } = await applyConfidenceDelta(supabase, row, CONFIDENCE_STALENESS_DELTA)
    currentByKey.set(outcomeKeyOf(row.memory_type, row.memory_key), decayedRow)
  }

  // 2. Generate candidates from authoritative sources only.
  const profileForMemory: ProfileForMemory = {
    id: profileRow.id,
    gym_id: profileRow.gym_id,
    primary_goal: profileRow.primary_goal,
    days_available: profileRow.days_available,
    available_equipment: profileRow.available_equipment,
    dietary_preference: profileRow.dietary_preference,
  }
  const signalsForMemory = (activeSignalsRes.data as ActiveSignalForMemory[] | null) ?? []
  const candidates: MemoryCandidate[] = [
    ...generateProfileMemoryCandidates(profileForMemory, now),
    ...generateSignalMemoryCandidates(signalsForMemory),
  ]

  // 3. Reconcile each candidate — create/reinforce/contradict/supersede/ignore.
  for (const candidate of candidates) {
    await reconcileCandidate(supabase, candidate, currentByKey, outcomes)
  }

  return { ok: true, outcomes }
}

/**
 * Member-level rebuild — RECONCILIATION, not delete-and-recreate (Part 30):
 * reinforcement/contradiction/supersession history and evidence provenance
 * are never erased. This is literally the same evaluation core as
 * event-driven processing; "rebuild" just means running it now against
 * whatever authoritative data currently exists rather than in response to
 * one specific event.
 */
export async function rebuildMemberMemories(supabase: SupabaseClient, memberId: string): Promise<EvaluateMemoryResult> {
  return evaluateMemberMemories(supabase, memberId)
}

export interface GetMemberMemoriesFilters {
  /** Default true: active + weakened only, excluding superseded/retired history. */
  activeOnly?: boolean
  memoryType?: MemoryType
  confidenceLevel?: ConfidenceLevel
}

/** Secure server-side read — never exposed directly to a client; no AI prompt injection in Phase 5A. */
export async function getMemberMemories(
  supabase: SupabaseClient,
  memberId: string,
  filters: GetMemberMemoriesFilters = {},
): Promise<MemoryRow[]> {
  let query = supabase.from('member_memories').select('*').eq('member_id', memberId)
  if (filters.activeOnly ?? true) query = query.in('status', ['active', 'weakened'] as MemoryStatus[])
  if (filters.memoryType) query = query.eq('memory_type', filters.memoryType)

  const { data } = await query.order('last_observed_at', { ascending: false })
  let rows = (data as MemoryRow[] | null) ?? []
  if (filters.confidenceLevel) rows = rows.filter(r => confidenceLevel(r.confidence_score) === filters.confidenceLevel)
  return rows
}
