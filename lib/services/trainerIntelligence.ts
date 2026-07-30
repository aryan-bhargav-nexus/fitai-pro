import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'
import { emitMemberEvent, type ActorType } from './events'
import { getVisibleMemberIds, assertCanAccessMember, type CallerProfile } from './permissions'
import type { SignalSeverity, SignalType } from '@/lib/signals/types'
import type {
  SignalSummary, IntelligenceFeedItem, IntelligenceFeedResult, FeedFilters, WorkflowStatus,
} from '@/lib/intelligence/types'
import {
  aggregateMemberSignals, calculateMemberPriority, determinePriorityLevel,
  selectPrimarySignal, selectRecommendedActions, formatSignalEvidence, type MemberScopedSignal,
} from '@/lib/intelligence/prioritization'
import { SEVERITY_RANK, SIGNAL_TYPE_LABELS, MAX_SECONDARY_SIGNALS_DISPLAY, DEFAULT_FEED_LIMIT, MAX_SIGNAL_ROWS_PER_QUERY } from '@/lib/intelligence/config'

// member_signals is the sole intelligence source — this file adds a human
// workflow layer (trainer_signal_actions) on top of it and never writes to
// member_signals itself. Detection lifecycle (Phase 3) and workflow
// lifecycle (Phase 4) stay fully decoupled: this file reads Phase 3's
// output but Phase 3 has zero awareness this file exists.

interface RawSignalRow {
  id: string
  member_id: string
  signal_type: string
  severity: SignalSeverity
  confidence: number | null
  first_detected_at: string
  last_detected_at: string
  detection_count: number
  metadata: Record<string, unknown> | null
}

interface WorkflowRow {
  id: string
  signal_id: string
  status: WorkflowStatus
  severity_at_action: SignalSeverity | null
  acted_by: string | null
  acted_at: string | null
  note: string | null
}

function toSignalSummary(row: RawSignalRow): MemberScopedSignal {
  return {
    id: row.id,
    memberId: row.member_id,
    signalType: row.signal_type as SignalType,
    severity: row.severity,
    confidence: row.confidence,
    firstDetectedAt: row.first_detected_at,
    lastDetectedAt: row.last_detected_at,
    detectionCount: row.detection_count,
    metadata: row.metadata ?? {},
  }
}

/**
 * Fetches every active signal for a gym, reconciles trainer workflow state
 * against current severity (resetting a materially-escalated, already-
 * handled item back to 'unreviewed'), aggregates by member, scores and
 * ranks. Two queries for signals/profiles/workflow regardless of gym size
 * — no N+1, no per-member fetch loop.
 *
 * Trainer Assignment: `staff` scopes the feed to members that trainer can
 * actually see (assigned + general) — a gym_owner/super_admin caller sees
 * every active signal in the gym, unchanged from before. See
 * lib/services/permissions.ts.
 */
export async function getTrainerIntelligenceFeed(
  supabase: SupabaseClient,
  gymId: string,
  staff: CallerProfile,
  filters: FeedFilters = {},
): Promise<IntelligenceFeedResult> {
  const empty: IntelligenceFeedResult = { attention: [], positive: [], summary: { needsAttention: 0, highPriority: 0, unreviewed: 0, positiveProgress: 0 }, total: 0 }

  const { data: signalRows, error: signalsError } = await supabase
    .from('member_signals')
    .select('id, member_id, signal_type, severity, confidence, first_detected_at, last_detected_at, detection_count, metadata')
    .eq('gym_id', gymId)
    .eq('status', 'active')
    // Session 3, Part 6 — a bare unbounded fetch here previously scaled with
    // every active signal across every active member in the gym. Ordered by
    // recency so a truncated result (extremely large gym) still keeps the
    // most-recently-active signals rather than an arbitrary DB-order slice.
    .order('last_detected_at', { ascending: false })
    .limit(MAX_SIGNAL_ROWS_PER_QUERY)

  if (signalsError) {
    await logError('trainer-intelligence:feed', signalsError.message, { severity: 'error', context: { gymId } })
    return empty
  }
  let rows = (signalRows as RawSignalRow[] | null) ?? []

  const visibleMemberIds = await getVisibleMemberIds(supabase, staff)
  if (visibleMemberIds !== 'all') {
    const visibleSet = new Set(visibleMemberIds)
    rows = rows.filter(r => visibleSet.has(r.member_id))
  }

  if (rows.length === 0) return empty

  const memberIds = Array.from(new Set(rows.map(r => r.member_id)))
  const signalIds = rows.map(r => r.id)

  const [profilesRes, workflowRes] = await Promise.all([
    supabase.from('profiles').select('id, name').in('id', memberIds),
    supabase.from('trainer_signal_actions').select('id, signal_id, status, severity_at_action, acted_by, acted_at, note').eq('gym_id', gymId).in('signal_id', signalIds),
  ])

  const memberNames = new Map<string, string>()
  for (const p of (profilesRes.data as { id: string; name: string }[] | null) ?? []) memberNames.set(p.id, p.name)

  const workflowBySignalId = new Map<string, WorkflowRow>()
  for (const w of (workflowRes.data as WorkflowRow[] | null) ?? []) workflowBySignalId.set(w.signal_id, w)

  // Escalation reconciliation: any already-handled row whose stored
  // severity is materially lower than the signal's CURRENT severity gets
  // reset to 'unreviewed'. Purely a comparison of stored vs. current rank —
  // detection_count never enters into it, so ordinary re-confirmations
  // never trigger a reset.
  const escalatedSignalIds = new Set<string>()
  const resets: PromiseLike<unknown>[] = []
  for (const row of rows) {
    const workflow = workflowBySignalId.get(row.id)
    if (!workflow || workflow.status === 'unreviewed') continue
    if (!workflow.severity_at_action) continue
    if (SEVERITY_RANK[row.severity] > SEVERITY_RANK[workflow.severity_at_action]) {
      escalatedSignalIds.add(row.id)
      workflow.status = 'unreviewed'
      workflow.severity_at_action = row.severity
      resets.push(
        supabase
          .from('trainer_signal_actions')
          .update({ status: 'unreviewed', severity_at_action: row.severity })
          .eq('id', workflow.id),
      )
    }
  }
  if (resets.length > 0) await Promise.all(resets)

  const summaries = rows.map(toSignalSummary)
  const groups = aggregateMemberSignals(summaries)

  const allAttention: IntelligenceFeedItem[] = []
  const positive: IntelligenceFeedItem[] = []

  for (const group of groups) {
    const negativeSignals: SignalSummary[] = group.signals.filter(s => s.signalType !== 'consistency.positive')
    const positiveSignal = group.signals.find(s => s.signalType === 'consistency.positive') ?? null
    const memberName = memberNames.get(group.memberId) ?? 'Unknown member'

    if (negativeSignals.length === 0) {
      if (!positiveSignal) continue
      const workflow = workflowBySignalId.get(positiveSignal.id) ?? null
      positive.push({
        memberId: group.memberId,
        memberName,
        priorityScore: 0,
        priorityLevel: 'positive',
        activeSignalCount: 1,
        primarySignalType: positiveSignal.signalType,
        primaryReason: SIGNAL_TYPE_LABELS[positiveSignal.signalType] ?? positiveSignal.signalType,
        primaryEvidence: formatSignalEvidence(positiveSignal),
        secondarySignals: [],
        recommendedActions: [{ signalType: positiveSignal.signalType, text: 'Recognize the member\'s consistency and reinforce their progress.' }],
        workflowStatus: workflow?.status ?? 'unreviewed',
        workflowSignalId: positiveSignal.id,
        actedBy: workflow?.acted_by ?? null,
        actedAt: workflow?.acted_at ?? null,
        note: workflow?.note ?? null,
        firstDetectedAt: positiveSignal.firstDetectedAt,
        lastChangedAt: positiveSignal.lastDetectedAt,
        escalated: false,
      })
      continue
    }

    const primary = selectPrimarySignal(negativeSignals, escalatedSignalIds)
    if (!primary) continue // unreachable given the length check above, but keeps TS happy
    const primaryWorkflow = workflowBySignalId.get(primary.id) ?? null
    const workflowStatus: WorkflowStatus = primaryWorkflow?.status ?? 'unreviewed'
    const escalated = escalatedSignalIds.has(primary.id)

    const score = calculateMemberPriority({ negativeSignals, workflowStatus, escalated })
    const level = determinePriorityLevel(score, true)
    const recommendedActions = selectRecommendedActions(primary, negativeSignals)

    const secondarySignals = negativeSignals
      .filter(s => s.id !== primary.id)
      .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])
      .slice(0, MAX_SECONDARY_SIGNALS_DISPLAY)
      .map(s => ({ signalType: s.signalType, evidence: formatSignalEvidence(s) }))

    const lastChangedAt = negativeSignals.reduce((latest, s) => (s.lastDetectedAt > latest ? s.lastDetectedAt : latest), negativeSignals[0].lastDetectedAt)
    const firstDetectedAt = negativeSignals.reduce((earliest, s) => (s.firstDetectedAt < earliest ? s.firstDetectedAt : earliest), negativeSignals[0].firstDetectedAt)

    allAttention.push({
      memberId: group.memberId,
      memberName,
      priorityScore: score,
      priorityLevel: level,
      activeSignalCount: negativeSignals.length,
      primarySignalType: primary.signalType,
      primaryReason: SIGNAL_TYPE_LABELS[primary.signalType] ?? primary.signalType,
      primaryEvidence: formatSignalEvidence(primary),
      secondarySignals,
      recommendedActions,
      workflowStatus,
      workflowSignalId: primary.id,
      actedBy: primaryWorkflow?.acted_by ?? null,
      actedAt: primaryWorkflow?.acted_at ?? null,
      note: primaryWorkflow?.note ?? null,
      firstDetectedAt,
      lastChangedAt,
      escalated,
    })
  }

  const fullAttention = allAttention.filter(i => i.workflowStatus !== 'dismissed')
  const summary = {
    needsAttention: fullAttention.length,
    highPriority: fullAttention.filter(i => i.priorityLevel === 'urgent' || i.priorityLevel === 'high').length,
    unreviewed: fullAttention.filter(i => i.workflowStatus === 'unreviewed').length,
    positiveProgress: positive.length,
  }

  let filteredAttention = filters.workflowStatus
    ? allAttention.filter(i => i.workflowStatus === filters.workflowStatus)
    : fullAttention
  if (filters.priority) filteredAttention = filteredAttention.filter(i => i.priorityLevel === filters.priority)
  if (filters.signalType) {
    filteredAttention = filteredAttention.filter(
      i => i.primarySignalType === filters.signalType || i.secondarySignals.some(s => s.signalType === filters.signalType),
    )
  }
  if (filters.search) {
    const q = filters.search.trim().toLowerCase()
    if (q) filteredAttention = filteredAttention.filter(i => i.memberName.toLowerCase().includes(q))
  }

  filteredAttention.sort((a, b) => b.priorityScore - a.priorityScore || a.memberName.localeCompare(b.memberName))
  let filteredPositive = positive
  if (filters.priority && filters.priority !== 'positive') filteredPositive = []
  if (filters.search) {
    const q = filters.search.trim().toLowerCase()
    if (q) filteredPositive = filteredPositive.filter(i => i.memberName.toLowerCase().includes(q))
  }
  filteredPositive.sort((a, b) => b.lastChangedAt.localeCompare(a.lastChangedAt))

  const total = filteredAttention.length
  const offset = filters.offset ?? 0
  const limit = filters.limit ?? DEFAULT_FEED_LIMIT
  const pagedAttention = filteredAttention.slice(offset, offset + limit)
  // Session 3, Part 6 — the positive feed had no bound at all (every member
  // with an active consistency.positive signal, unbounded). A simple fixed
  // cap is enough here (no offset/paging UI requested for this secondary
  // list) — summary.positiveProgress above is already computed from the
  // full, untruncated list, so the count shown to trainers stays accurate
  // even when the returned list itself is capped.
  const pagedPositive = filteredPositive.slice(0, limit)

  return { attention: pagedAttention, positive: pagedPositive, summary, total }
}

export interface RecordWorkflowActionInput {
  signalId: string
  gymId: string
  actorId: string
  actorRole: 'trainer' | 'gym_owner'
  action: Exclude<WorkflowStatus, 'unreviewed'>
  note?: string | null
}

export type RecordWorkflowActionResult =
  | { ok: true; row: WorkflowRow }
  | { ok: false; error: string; status: 404 | 403 | 500 }

const EVENT_TYPE_FOR_ACTION: Record<Exclude<WorkflowStatus, 'unreviewed'>, 'intelligence.acknowledged' | 'intelligence.actioned' | 'intelligence.dismissed'> = {
  acknowledged: 'intelligence.acknowledged',
  actioned: 'intelligence.actioned',
  dismissed: 'intelligence.dismissed',
}

/**
 * Idempotent by design: trainer_signal_actions is unique on signal_id, so
 * a repeated request (retry, double-click) always resolves to the same
 * single row rather than creating a duplicate.
 */
export async function recordWorkflowAction(
  supabase: SupabaseClient,
  input: RecordWorkflowActionInput,
): Promise<RecordWorkflowActionResult> {
  const { data: signal, error: signalError } = await supabase
    .from('member_signals')
    .select('id, gym_id, member_id, severity')
    .eq('id', input.signalId)
    .maybeSingle()

  if (signalError) {
    await logError('trainer-intelligence:action-lookup', signalError, { severity: 'error', context: { signalId: input.signalId } })
    return { ok: false, error: "Couldn't record this action. Please try again.", status: 500 }
  }
  if (!signal) return { ok: false, error: 'Signal not found', status: 404 }
  // The core tenant-isolation check: a trainer can only act on a signal
  // that belongs to their own gym, regardless of what signalId is passed.
  if (signal.gym_id !== input.gymId) return { ok: false, error: 'Forbidden', status: 403 }

  // Trainer Assignment: a trainer may only act on a signal for a member
  // they can actually see (assigned or general) — never another trainer's
  // assigned member, even within the same gym. gym_owner is unaffected.
  const canAccess = await assertCanAccessMember(
    supabase,
    { id: input.actorId, role: input.actorRole, gym_id: input.gymId },
    signal.member_id,
  )
  if (!canAccess) return { ok: false, error: 'Forbidden', status: 403 }

  const now = new Date().toISOString()
  const { data: existing } = await supabase
    .from('trainer_signal_actions')
    .select('id, note')
    .eq('signal_id', input.signalId)
    .maybeSingle()

  const payload = {
    gym_id: signal.gym_id,
    signal_id: input.signalId,
    member_id: signal.member_id,
    status: input.action,
    severity_at_action: signal.severity,
    acted_by: input.actorId,
    acted_at: now,
    note: input.note !== undefined ? input.note : (existing?.note ?? null),
  }

  let row: WorkflowRow | null = null
  if (existing) {
    const { data, error } = await supabase.from('trainer_signal_actions').update(payload).eq('id', existing.id).select().single()
    if (error) {
      await logError('trainer-intelligence:action-update', error, { severity: 'error', context: { signalId: input.signalId } })
      return { ok: false, error: "Couldn't record this action. Please try again.", status: 500 }
    }
    row = data as WorkflowRow
  } else {
    const { data, error } = await supabase.from('trainer_signal_actions').insert(payload).select().single()
    if (error) {
      if (error.code === '23505') {
        // Lost a race with a simultaneous first action on the same signal —
        // reconcile onto whatever row now exists rather than erroring.
        const { data: retryExisting } = await supabase.from('trainer_signal_actions').select('id').eq('signal_id', input.signalId).maybeSingle()
        if (retryExisting) {
          const { data: updated, error: updateError } = await supabase.from('trainer_signal_actions').update(payload).eq('id', retryExisting.id).select().single()
          if (updateError) {
            await logError('trainer-intelligence:action-reconcile', updateError, { severity: 'error', context: { signalId: input.signalId } })
            return { ok: false, error: "Couldn't record this action. Please try again.", status: 500 }
          }
          row = updated as WorkflowRow
        }
      } else {
        await logError('trainer-intelligence:action-insert', error, { severity: 'error', context: { signalId: input.signalId } })
        return { ok: false, error: "Couldn't record this action. Please try again.", status: 500 }
      }
    } else {
      row = data as WorkflowRow
    }
  }
  if (!row) return { ok: false, error: 'Failed to record workflow action', status: 500 }

  const actorType: ActorType = input.actorRole === 'gym_owner' ? 'owner' : 'trainer'
  const emitResult = await emitMemberEvent(supabase, {
    eventType: EVENT_TYPE_FOR_ACTION[input.action],
    memberId: signal.member_id,
    gymId: signal.gym_id,
    payload: { signal_id: input.signalId, workflow_action_id: row.id },
    actorType,
    actorId: input.actorId,
    source: 'trainer-intelligence',
    // See the "No generically-safe default" comment in lib/events/registry.ts
    // — the same workflow row id is reused across later transitions, so a
    // static key would collide. Timestamp makes each transition unique.
    idempotencyKey: `${EVENT_TYPE_FOR_ACTION[input.action]}:${row.id}:${now}`,
  })
  if (!emitResult.ok) {
    await logError('trainer-intelligence:action-event', emitResult.error, { severity: 'warning', memberId: signal.member_id, context: { signalId: input.signalId, action: input.action } })
  }

  return { ok: true, row }
}
