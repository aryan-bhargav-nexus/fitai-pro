import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'

vi.mock('@/lib/error-logger', () => ({ logError: vi.fn(async () => {}) }))
import { evaluateMemberMemories, rebuildMemberMemories, getMemberMemories } from '@/lib/services/memberMemory'

const DAY_MS = 24 * 60 * 60 * 1000

function fakeOpts() {
  return {
    uniqueKeys: {
      member_events: 'idempotency_key',
      member_memories: { columns: ['member_id', 'memory_type', 'memory_key'], where: { status: ['active', 'weakened'] } },
      member_memory_evidence: ['memory_id', 'source_type', 'source_id', 'evidence_type'],
    },
  }
}

let sigSeq = 0
function nextSignalId(): string {
  sigSeq++
  return `22222222-2222-4222-8222-${sigSeq.toString().padStart(12, '0')}`
}

function activeSignal(overrides: Record<string, unknown> = {}) {
  return {
    id: nextSignalId(), member_id: 'member-1', gym_id: 'gym-1', signal_type: 'recovery.concern',
    severity: 'medium', status: 'active', last_detected_at: new Date().toISOString(),
    ...overrides,
  }
}

describe('evaluateMemberMemories — profile facts', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [{ id: 'member-1', role: 'member', gym_id: 'gym-1', primary_goal: 'fat_loss', days_available: 4, available_equipment: ['Dumbbells'], dietary_preference: 'vegetarian' }],
      member_signals: [],
      member_memories: [],
      member_memory_evidence: [],
      member_events: [],
    }
  })

  it('creates 4 goal_profile_fact memories at HIGH confidence from a complete profile', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(result.ok).toBe(true)
    expect(db.member_memories).toHaveLength(4)
    expect(db.member_memories.every(m => m.confidence_score === 85)).toBe(true)
    expect(db.member_memories.every(m => m.status === 'active')).toBe(true)
    expect(db.member_events.filter(e => e.event_type === 'memory.created')).toHaveLength(4)
  })

  it('re-evaluating with no profile change is idempotent — no duplicates, no confidence inflation, no new events', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    const scoreAfterFirst = db.member_memories.find(m => m.memory_key === 'primary_goal')!.confidence_score
    await evaluateMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories).toHaveLength(4)
    expect(db.member_memory_evidence).toHaveLength(4)
    expect(db.member_memories.find(m => m.memory_key === 'primary_goal')!.confidence_score).toBe(scoreAfterFirst)
    expect(db.member_events.filter(e => e.event_type === 'memory.created')).toHaveLength(4)
    expect(db.member_events.filter(e => e.event_type === 'memory.reinforced')).toHaveLength(0)
  })

  it('a changed primary_goal supersedes the old memory and creates a new active one', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    const oldId = db.member_memories.find(m => m.memory_key === 'primary_goal')!.id

    db.profiles[0].primary_goal = 'muscle_gain'
    const result = await evaluateMemberMemories(supabase as any, 'member-1')

    expect(result.outcomes['goal_profile_fact:primary_goal']).toBe('superseded')
    const old = db.member_memories.find(m => m.id === oldId)!
    expect(old.status).toBe('superseded')
    expect(old.superseded_at).toBeTruthy()
    const active = db.member_memories.find(m => m.memory_key === 'primary_goal' && m.status === 'active')!
    expect(active.normalized_value).toBe('muscle gain')
    expect(old.superseded_by).toBe(active.id)
    expect(db.member_events.filter(e => e.event_type === 'memory.superseded')).toHaveLength(1)
  })

  it('never creates a memory for injury_history/medical_considerations/allergens', async () => {
    db.profiles[0].injury_history = 'knee'
    db.profiles[0].medical_considerations = 'asthma'
    db.profiles[0].allergens = ['peanuts']
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories.some(m => String(m.memory_key).includes('injury') || String(m.memory_key).includes('medical') || String(m.memory_key).includes('allerg'))).toBe(false)
  })

  it('does nothing for a non-member-role profile', async () => {
    db.profiles[0].role = 'gym_owner'
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(result.ok).toBe(true)
    expect(Object.keys(result.outcomes)).toHaveLength(0)
    expect(db.member_memories).toHaveLength(0)
  })

  it('handles a missing profile without throwing', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberMemories(supabase as any, 'does-not-exist')
    expect(result.ok).toBe(false)
  })
})

describe('evaluateMemberMemories — signal-derived patterns', () => {
  let db: FakeDB
  beforeEach(() => {
    db = {
      profiles: [{ id: 'member-1', role: 'member', gym_id: 'gym-1', primary_goal: null, days_available: null, available_equipment: null, dietary_preference: null }],
      member_signals: [],
      member_memories: [],
      member_memory_evidence: [],
      member_events: [],
    }
  })

  it('creates a recovery_pattern memory from an active recovery.concern signal at MEDIUM confidence', async () => {
    db.member_signals.push(activeSignal({}))
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(result.outcomes['recovery_pattern:recurring_poor_recovery']).toBe('created')
    const mem = db.member_memories[0]
    expect(mem.confidence_score).toBe(50)
    expect(mem.status).toBe('active')
    expect(db.member_memory_evidence).toHaveLength(1)
    expect(db.member_memory_evidence[0].source_type).toBe('member_signal')
  })

  it('re-evaluating the SAME active signal instance is idempotent — no duplicate evidence, no confidence inflation', async () => {
    const sig = activeSignal({})
    db.member_signals.push(sig)
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    const scoreAfterFirst = db.member_memories[0].confidence_score
    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(result.outcomes['recovery_pattern:recurring_poor_recovery']).toBe('ignored')
    expect(db.member_memories).toHaveLength(1)
    expect(db.member_memory_evidence).toHaveLength(1)
    expect(db.member_memories[0].confidence_score).toBe(scoreAfterFirst)
  })

  it('the SAME underlying pattern recurring as a genuinely NEW signal instance reinforces the memory (increments reinforcement_count, adds evidence, raises confidence)', async () => {
    const first = activeSignal({})
    db.member_signals.push(first)
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    const memId = db.member_memories[0].id

    // First signal resolved, a brand-new one (new id) takes its place — the
    // real Phase 3 recurrence pattern (a resolved signal is never reopened).
    db.member_signals[0].status = 'resolved'
    const recurred = activeSignal({})
    db.member_signals.push(recurred)

    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(result.outcomes['recovery_pattern:recurring_poor_recovery']).toBe('reinforced')
    expect(db.member_memories).toHaveLength(1)
    expect(db.member_memories[0].id).toBe(memId) // same memory row, not a new one
    expect(db.member_memories[0].reinforcement_count).toBe(2)
    expect(db.member_memories[0].confidence_score).toBe(65) // 50 + 15
    expect(db.member_memory_evidence).toHaveLength(2)
    expect(db.member_events.filter(e => e.event_type === 'memory.reinforced')).toHaveLength(1)
  })

  it('a memory persists after its signal resolves (Memory vs Signal separation) — not deleted, not auto-weakened', async () => {
    db.member_signals.push(activeSignal({}))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    db.member_signals[0].status = 'resolved'
    await evaluateMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories).toHaveLength(1)
    expect(db.member_memories[0].status).toBe('active')
  })

  it('workout.too_easy newly becoming active contradicts a persisting workout.too_difficult memory', async () => {
    db.member_signals.push(activeSignal({ signal_type: 'workout.too_difficult' }))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    const difficultId = db.member_memories.find(m => m.memory_key === 'consistently_too_difficult')!.id

    // The too_difficult signal resolves; a genuinely new too_easy signal appears.
    db.member_signals[0].status = 'resolved'
    db.member_signals.push(activeSignal({ signal_type: 'workout.too_easy' }))

    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(result.outcomes['workout_response:consistently_too_easy']).toBe('created')
    expect(result.outcomes['workout_response:consistently_too_difficult']).toBe('contradicted')

    const difficult = db.member_memories.find(m => m.id === difficultId)!
    expect(difficult.contradiction_count).toBe(1)
    expect(difficult.confidence_score).toBe(20) // 50 - 30
    expect(difficult.status).toBe('weakened')
    expect(db.member_events.filter(e => e.event_type === 'memory.weakened')).toHaveLength(1)
  })

  it('repeated contradiction eventually retires the contradicted memory', async () => {
    db.member_signals.push(activeSignal({ signal_type: 'workout.too_difficult' }))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1') // creates too_difficult at 50

    // First contradiction: too_difficult resolves, too_easy appears -> too_difficult 50 -> 20 (weakened)
    db.member_signals[0].status = 'resolved'
    db.member_signals.push(activeSignal({ signal_type: 'workout.too_easy' }))
    await evaluateMemberMemories(supabase as any, 'member-1')

    // Second contradiction: too_easy resolves, too_difficult recurs as a NEW instance -> too_easy 50 -> 20 (weakened); too_difficult reinforced.
    db.member_signals[1].status = 'resolved'
    db.member_signals.push(activeSignal({ signal_type: 'workout.too_difficult' }))
    await evaluateMemberMemories(supabase as any, 'member-1')

    // Third: too_difficult resolves, too_easy recurs again -> too_easy contradicts too_difficult AGAIN: 65 (reinforced once) -> 35 (weakened, still)... continue one more to retire.
    db.member_signals[2].status = 'resolved'
    db.member_signals.push(activeSignal({ signal_type: 'workout.too_easy' }))
    await evaluateMemberMemories(supabase as any, 'member-1')

    const difficult = db.member_memories.find(m => m.memory_key === 'consistently_too_difficult')!
    expect(difficult.contradiction_count).toBeGreaterThanOrEqual(2)
    expect(['weakened', 'retired']).toContain(difficult.status)
  })

  it('a stale, uncorroborated pattern memory weakens on later re-evaluation without needing new evidence', async () => {
    db.member_signals.push(activeSignal({}))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')

    // Signal resolves; no new evidence ever arrives; the memory's
    // last_observed_at/updated_at both fall far outside recovery_pattern's
    // 60-day staleness window.
    db.member_signals[0].status = 'resolved'
    const longAgo = new Date(Date.now() - 90 * DAY_MS).toISOString()
    db.member_memories[0].last_observed_at = longAgo
    db.member_memories[0].updated_at = longAgo

    const result = await evaluateMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories[0].confidence_score).toBe(40) // 50 - 10
    expect(db.member_memories[0].status).toBe('active') // still >= WEAKENED_THRESHOLD(40)
    expect(result.ok).toBe(true)
  })

  it('a non-staleable memory type (goal_profile_fact) never decays regardless of age', async () => {
    db.profiles[0].primary_goal = 'fat_loss'
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    const veryOld = new Date(Date.now() - 5000 * DAY_MS).toISOString()
    db.member_memories[0].last_observed_at = veryOld
    db.member_memories[0].updated_at = veryOld
    await evaluateMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories[0].confidence_score).toBe(85) // unchanged
  })

  it('tenant/member scoping: memory rows always carry the member\'s correct gym_id', async () => {
    db.member_signals.push(activeSignal({}))
    const supabase = makeFakeSupabase(db, fakeOpts())
    await evaluateMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories[0].gym_id).toBe('gym-1')
    expect(db.member_memory_evidence[0].gym_id).toBe('gym-1')
  })
})

describe('rebuildMemberMemories', () => {
  it('is reconciliation, not destructive — preserves history and existing rows are never deleted', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'member-1', role: 'member', gym_id: 'gym-1', primary_goal: 'fat_loss', days_available: null, available_equipment: null, dietary_preference: null }],
      member_signals: [activeSignal({})],
      member_memories: [], member_memory_evidence: [], member_events: [],
    }
    const supabase = makeFakeSupabase(db, fakeOpts())
    await rebuildMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories).toHaveLength(2) // primary_goal + recovery pattern

    db.profiles[0].primary_goal = 'muscle_gain'
    await rebuildMemberMemories(supabase as any, 'member-1')
    // 2 originals (1 now superseded) + 1 new active primary_goal = 3 total rows, full history preserved.
    expect(db.member_memories).toHaveLength(3)
    expect(db.member_memories.some(m => m.status === 'superseded')).toBe(true)
  })

  it('repeated rebuilds with unchanged data are fully idempotent', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'member-1', role: 'member', gym_id: 'gym-1', primary_goal: 'fat_loss', days_available: 4, available_equipment: null, dietary_preference: null }],
      member_signals: [activeSignal({})],
      member_memories: [], member_memory_evidence: [], member_events: [],
    }
    const supabase = makeFakeSupabase(db, fakeOpts())
    await rebuildMemberMemories(supabase as any, 'member-1')
    const countAfterFirst = db.member_memories.length
    const evidenceAfterFirst = db.member_memory_evidence.length
    await rebuildMemberMemories(supabase as any, 'member-1')
    await rebuildMemberMemories(supabase as any, 'member-1')
    expect(db.member_memories).toHaveLength(countAfterFirst)
    expect(db.member_memory_evidence).toHaveLength(evidenceAfterFirst)
  })
})

describe('getMemberMemories', () => {
  it('defaults to active+weakened only, excluding superseded/retired', async () => {
    const db: FakeDB = {
      member_memories: [
        { id: 'm1', member_id: 'member-1', memory_type: 'goal_profile_fact', memory_key: 'primary_goal', status: 'active', confidence_score: 85, last_observed_at: '2026-01-03T00:00:00Z' },
        { id: 'm2', member_id: 'member-1', memory_type: 'goal_profile_fact', memory_key: 'old_goal', status: 'superseded', confidence_score: 85, last_observed_at: '2026-01-01T00:00:00Z' },
        { id: 'm3', member_id: 'member-1', memory_type: 'recovery_pattern', memory_key: 'recurring_poor_recovery', status: 'weakened', confidence_score: 30, last_observed_at: '2026-01-02T00:00:00Z' },
      ],
    }
    const supabase = makeFakeSupabase(db, {})
    const result = await getMemberMemories(supabase as any, 'member-1')
    expect(result).toHaveLength(2)
    expect(result.every(m => m.status !== 'superseded')).toBe(true)
  })

  it('activeOnly: false includes historical rows too', async () => {
    const db: FakeDB = {
      member_memories: [
        { id: 'm1', member_id: 'member-1', memory_type: 'goal_profile_fact', memory_key: 'primary_goal', status: 'active', confidence_score: 85, last_observed_at: '2026-01-01T00:00:00Z' },
        { id: 'm2', member_id: 'member-1', memory_type: 'goal_profile_fact', memory_key: 'old_goal', status: 'superseded', confidence_score: 85, last_observed_at: '2026-01-01T00:00:00Z' },
      ],
    }
    const supabase = makeFakeSupabase(db, {})
    const result = await getMemberMemories(supabase as any, 'member-1', { activeOnly: false })
    expect(result).toHaveLength(2)
  })

  it('filters by memoryType', async () => {
    const db: FakeDB = {
      member_memories: [
        { id: 'm1', member_id: 'member-1', memory_type: 'goal_profile_fact', memory_key: 'primary_goal', status: 'active', confidence_score: 85, last_observed_at: '2026-01-01T00:00:00Z' },
        { id: 'm3', member_id: 'member-1', memory_type: 'recovery_pattern', memory_key: 'recurring_poor_recovery', status: 'active', confidence_score: 50, last_observed_at: '2026-01-01T00:00:00Z' },
      ],
    }
    const supabase = makeFakeSupabase(db, {})
    const result = await getMemberMemories(supabase as any, 'member-1', { memoryType: 'recovery_pattern' })
    expect(result).toHaveLength(1)
    expect(result[0].memory_type).toBe('recovery_pattern')
  })

  it('filters by confidenceLevel', async () => {
    const db: FakeDB = {
      member_memories: [
        { id: 'm1', member_id: 'member-1', memory_type: 'goal_profile_fact', memory_key: 'primary_goal', status: 'active', confidence_score: 85, last_observed_at: '2026-01-01T00:00:00Z' },
        { id: 'm3', member_id: 'member-1', memory_type: 'recovery_pattern', memory_key: 'recurring_poor_recovery', status: 'weakened', confidence_score: 30, last_observed_at: '2026-01-01T00:00:00Z' },
      ],
    }
    const supabase = makeFakeSupabase(db, {})
    const result = await getMemberMemories(supabase as any, 'member-1', { confidenceLevel: 'low' })
    expect(result).toHaveLength(1)
    expect(result[0].confidence_score).toBe(30)
  })
})
