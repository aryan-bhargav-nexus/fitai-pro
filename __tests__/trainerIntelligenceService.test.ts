import { describe, it, expect, beforeEach, vi } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { getTrainerIntelligenceFeed, recordWorkflowAction } from '@/lib/services/trainerIntelligence'
import type { CallerProfile } from '@/lib/services/permissions'

// A gym_owner caller sees the whole gym, matching every pre-Trainer-
// Assignment test's implicit assumption (no per-member scoping).
const OWNER_CALLER: CallerProfile = { id: 'owner-1', role: 'gym_owner', gym_id: 'gym-1' }

function fakeOpts() {
  return {
    uniqueKeys: {
      member_events: 'idempotency_key',
      trainer_signal_actions: 'signal_id',
    },
  }
}

let signalSeq = 0
// member_signals.id flows into intelligence.* event payloads, which
// validate signal_id with z.string().uuid() — must be UUID-shaped, same
// reasoning as testUtils.ts's nextFakeId().
function nextSignalId(): string {
  signalSeq++
  return `11111111-1111-4111-8111-${signalSeq.toString().padStart(12, '0')}`
}

const SIGNAL_1_ID = '11111111-1111-4111-8111-000000000001'

function activeSignal(overrides: Record<string, unknown>) {
  return {
    id: nextSignalId(),
    gym_id: 'gym-1',
    member_id: 'member-1',
    signal_type: 'recovery.concern',
    severity: 'medium',
    status: 'active',
    confidence: 0.7,
    first_detected_at: '2020-01-01T00:00:00Z',
    last_detected_at: '2020-01-01T00:00:00Z',
    detection_count: 2,
    metadata: { poorCount: 2, windowSize: 3 },
    ...overrides,
  }
}

describe('getTrainerIntelligenceFeed', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [
        { id: 'member-1', name: 'Aryan', role: 'member', gym_id: 'gym-1' },
        { id: 'member-2', name: 'Bhavna', role: 'member', gym_id: 'gym-1' },
        { id: 'member-3', name: 'Chetan', role: 'member', gym_id: 'gym-2' },
      ],
      member_signals: [],
      trainer_signal_actions: [],
      member_events: [],
    }
  })

  it('an empty gym returns an empty feed with zeroed summary', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(0)
    expect(result.positive).toHaveLength(0)
    expect(result.summary.needsAttention).toBe(0)
  })

  it('aggregates multiple active signals for one member into a single feed item', async () => {
    db.member_signals.push(
      activeSignal({ signal_type: 'recovery.concern', severity: 'high' }),
      activeSignal({ signal_type: 'soreness.high', severity: 'medium' }),
    )
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(1)
    expect(result.attention[0].memberId).toBe('member-1')
    expect(result.attention[0].activeSignalCount).toBe(2)
    expect(result.attention[0].primarySignalType).toBe('recovery.concern') // higher severity
  })

  it('a member with no workflow row defaults to unreviewed', async () => {
    db.member_signals.push(activeSignal({}))
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention[0].workflowStatus).toBe('unreviewed')
  })

  it('a member with only an active positive-consistency signal appears in the positive bucket, not the attention queue', async () => {
    db.member_signals.push(activeSignal({ signal_type: 'consistency.positive', severity: 'info', metadata: { checkinsConsidered: 4 } }))
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(0)
    expect(result.positive).toHaveLength(1)
    expect(result.summary.positiveProgress).toBe(1)
  })

  it('a member with both a negative and a positive signal appears only in the attention queue', async () => {
    db.member_signals.push(
      activeSignal({ signal_type: 'recovery.concern', severity: 'medium' }),
      activeSignal({ signal_type: 'consistency.positive', severity: 'info' }),
    )
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(1)
    expect(result.positive).toHaveLength(0)
  })

  it('a resolved signal (status != active) never appears in the feed', async () => {
    db.member_signals.push(activeSignal({ status: 'resolved' }))
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(0)
  })

  it('a materially escalated, already-acknowledged signal is reset to unreviewed', async () => {
    const signal = activeSignal({ severity: 'high' })
    db.member_signals.push(signal)
    db.trainer_signal_actions.push({
      id: 'action-1', gym_id: 'gym-1', signal_id: signal.id, member_id: 'member-1',
      status: 'acknowledged', severity_at_action: 'medium', acted_by: 'trainer-1', acted_at: '2020-01-01T00:00:00Z', note: null,
    })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention[0].workflowStatus).toBe('unreviewed')
    expect(result.attention[0].escalated).toBe(true)
    expect(db.trainer_signal_actions[0].status).toBe('unreviewed')
    expect(db.trainer_signal_actions[0].severity_at_action).toBe('high')
  })

  it('an ordinary re-confirmation (same severity, higher detection_count) does NOT reset workflow status', async () => {
    const signal = activeSignal({ severity: 'medium', detection_count: 9 })
    db.member_signals.push(signal)
    db.trainer_signal_actions.push({
      id: 'action-1', gym_id: 'gym-1', signal_id: signal.id, member_id: 'member-1',
      status: 'acknowledged', severity_at_action: 'medium', acted_by: 'trainer-1', acted_at: '2020-01-01T00:00:00Z', note: null,
    })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention[0].workflowStatus).toBe('acknowledged')
    expect(result.attention[0].escalated).toBe(false)
  })

  it('a dismissed item is excluded from the default attention queue but summary still counts it out', async () => {
    const signal = activeSignal({})
    db.member_signals.push(signal)
    db.trainer_signal_actions.push({
      id: 'action-1', gym_id: 'gym-1', signal_id: signal.id, member_id: 'member-1',
      status: 'dismissed', severity_at_action: 'medium', acted_by: 'trainer-1', acted_at: '2020-01-01T00:00:00Z', note: null,
    })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(0)
    expect(result.summary.needsAttention).toBe(0)
  })

  it('an explicit workflowStatus=dismissed filter surfaces dismissed items', async () => {
    const signal = activeSignal({})
    db.member_signals.push(signal)
    db.trainer_signal_actions.push({
      id: 'action-1', gym_id: 'gym-1', signal_id: signal.id, member_id: 'member-1',
      status: 'dismissed', severity_at_action: 'medium', acted_by: 'trainer-1', acted_at: '2020-01-01T00:00:00Z', note: null,
    })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER, { workflowStatus: 'dismissed' })
    expect(result.attention).toHaveLength(1)
    expect(result.attention[0].workflowStatus).toBe('dismissed')
  })

  it('tenant isolation: Gym A cannot see Gym B signals', async () => {
    db.member_signals.push(activeSignal({ gym_id: 'gym-2', member_id: 'member-3' }))
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER)
    expect(result.attention).toHaveLength(0)
  })

  it('priority filter only returns matching items', async () => {
    db.member_signals.push(
      activeSignal({ member_id: 'member-1', severity: 'high' }),
      activeSignal({ member_id: 'member-2', signal_type: 'bca.reassessment_overdue', severity: 'low', metadata: { daysSince: 30 } }),
    )
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER, { priority: 'low' })
    expect(result.attention.every(i => i.priorityLevel === 'low')).toBe(true)
  })

  it('search filters by member name', async () => {
    db.member_signals.push(activeSignal({ member_id: 'member-1' }), activeSignal({ member_id: 'member-2' }))
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainerIntelligenceFeed(supabase as any, 'gym-1', OWNER_CALLER, { search: 'Bhav' })
    expect(result.attention).toHaveLength(1)
    expect(result.attention[0].memberName).toBe('Bhavna')
  })
})

describe('recordWorkflowAction', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [
        { id: 'member-1', name: 'Aryan', role: 'member', gym_id: 'gym-1', assigned_trainer_id: null },
      ],
      member_signals: [activeSignal({ id: SIGNAL_1_ID })],
      trainer_signal_actions: [],
      member_events: [],
    }
  })

  it('creates a workflow row on first action and emits an event', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await recordWorkflowAction(supabase as any, {
      signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'acknowledged',
    })
    expect(result.ok).toBe(true)
    expect(db.trainer_signal_actions).toHaveLength(1)
    expect(db.trainer_signal_actions[0].status).toBe('acknowledged')
    expect(db.member_events.filter(e => e.event_type === 'intelligence.acknowledged')).toHaveLength(1)
  })

  it('repeated identical action requests do not create duplicate workflow rows', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    await recordWorkflowAction(supabase as any, { signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'acknowledged' })
    await recordWorkflowAction(supabase as any, { signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'acknowledged' })
    expect(db.trainer_signal_actions).toHaveLength(1)
  })

  it('moving from acknowledged to actioned updates the same row, not a new one', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    await recordWorkflowAction(supabase as any, { signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'acknowledged' })
    const firstId = db.trainer_signal_actions[0].id
    await recordWorkflowAction(supabase as any, { signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'actioned' })
    expect(db.trainer_signal_actions).toHaveLength(1)
    expect(db.trainer_signal_actions[0].id).toBe(firstId)
    expect(db.trainer_signal_actions[0].status).toBe('actioned')
  })

  it('dismissal does not touch the underlying signal row at all', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    await recordWorkflowAction(supabase as any, { signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'dismissed' })
    expect(db.member_signals[0].status).toBe('active')
    expect(db.member_signals[0].severity).toBe('medium')
  })

  it('rejects acting on a signal that belongs to a different gym (tenant spoofing)', async () => {
    db.member_signals[0].gym_id = 'gym-2'
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await recordWorkflowAction(supabase as any, { signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'acknowledged' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.status).toBe(403)
    expect(db.trainer_signal_actions).toHaveLength(0)
  })

  it('rejects acting on a non-existent signal', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await recordWorkflowAction(supabase as any, { signalId: 'does-not-exist', gymId: 'gym-1', actorId: 'trainer-1', actorRole: 'trainer', action: 'acknowledged' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.status).toBe(404)
  })

  it('records the acting trainer and an optional note', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await recordWorkflowAction(supabase as any, {
      signalId: SIGNAL_1_ID, gymId: 'gym-1', actorId: 'trainer-7', actorRole: 'gym_owner', action: 'actioned', note: 'Spoke with member.',
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.row.acted_by).toBe('trainer-7')
      expect(result.row.note).toBe('Spoke with member.')
    }
  })
})
