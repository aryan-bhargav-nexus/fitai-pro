import { describe, it, expect } from 'vitest'
import { PAYLOAD_SCHEMAS } from '@/lib/events/types'
import { EVENT_REGISTRY, isKnownEventType, isKnownSource } from '@/lib/events/registry'

describe('event type registry', () => {
  it('recognises exactly the 7 approved Phase 1 event types, the 2 approved Phase 2 check-in events, the 3 approved Phase 3 signal events, the 3 approved Phase 4 intelligence events, the 5 approved Phase 5A memory events, and the 3 approved Phase 2C workout events', () => {
    const types = Object.keys(PAYLOAD_SCHEMAS).sort()
    expect(types).toEqual(
      [
        'attendance.checked_in',
        'bca.processed',
        'bca.uploaded',
        'checkin.completed',
        'checkin.started',
        'member.created',
        'plan.edited',
        'plan.generated',
        'profile.completed',
        'signal.created',
        'signal.updated',
        'signal.resolved',
        'intelligence.acknowledged',
        'intelligence.actioned',
        'intelligence.dismissed',
        'memory.created',
        'memory.reinforced',
        'memory.weakened',
        'memory.superseded',
        'memory.retired',
        'workout.started',
        'workout.completed',
        'workout.abandoned',
      ].sort(),
    )
  })

  it('rejects an unknown event type', () => {
    expect(isKnownEventType('workout.set_logged')).toBe(false) // deliberately never added — Part 17, no per-set event
    expect(isKnownEventType('plan.generated')).toBe(true)
  })

  it('rejects an unknown event source', () => {
    expect(isKnownSource('some-random-string')).toBe(false)
    expect(isKnownSource('plan-generation')).toBe(true)
  })

  describe('payload validation (zod)', () => {
    it('accepts a valid plan.generated payload', () => {
      const result = PAYLOAD_SCHEMAS['plan.generated'].safeParse({
        plan_id: '11111111-1111-1111-1111-111111111111',
        plan_version_id: '22222222-2222-2222-2222-222222222222',
        generation_source: 'onboarding',
      })
      expect(result.success).toBe(true)
    })

    it('rejects a plan.generated payload with a non-uuid plan_id', () => {
      const result = PAYLOAD_SCHEMAS['plan.generated'].safeParse({
        plan_id: 'not-a-uuid',
        plan_version_id: null,
        generation_source: 'onboarding',
      })
      expect(result.success).toBe(false)
    })

    it('rejects a payload with an invalid enum value', () => {
      const result = PAYLOAD_SCHEMAS['plan.generated'].safeParse({
        plan_id: '11111111-1111-1111-1111-111111111111',
        plan_version_id: null,
        generation_source: 'nightly_batch_job', // not in the approved enum
      })
      expect(result.success).toBe(false)
    })

    it('rejects a payload missing a required field', () => {
      const result = PAYLOAD_SCHEMAS['bca.processed'].safeParse({})
      expect(result.success).toBe(false)
    })

    it('accepts a valid attendance.checked_in payload', () => {
      const result = PAYLOAD_SCHEMAS['attendance.checked_in'].safeParse({
        attendance_log_id: '33333333-3333-3333-3333-333333333333',
        check_in_date: '2026-07-11',
        method: 'request',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('idempotency key determinism', () => {
    it('produces the same key for the same logical event (retry-safe)', () => {
      const key1 = EVENT_REGISTRY['plan.generated'].idempotencyKey('member-1', {
        plan_id: 'plan-1',
        plan_version_id: null,
        generation_source: 'onboarding',
      })
      const key2 = EVENT_REGISTRY['plan.generated'].idempotencyKey('member-1', {
        plan_id: 'plan-1',
        plan_version_id: null,
        generation_source: 'onboarding',
      })
      expect(key1).toBe(key2)
    })

    it('produces different keys for genuinely different events', () => {
      const keyA = EVENT_REGISTRY['plan.generated'].idempotencyKey('member-1', {
        plan_id: 'plan-1',
        plan_version_id: null,
        generation_source: 'onboarding',
      })
      const keyB = EVENT_REGISTRY['plan.generated'].idempotencyKey('member-1', {
        plan_id: 'plan-2',
        plan_version_id: null,
        generation_source: 'onboarding',
      })
      expect(keyA).not.toBe(keyB)
    })

    it('profile.completed keys on member + the profile update timestamp, so a genuine re-onboarding is not deduped away', () => {
      const first = EVENT_REGISTRY['profile.completed'].idempotencyKey('member-1', { profile_updated_at: '2026-01-01T00:00:00Z' })
      const rescan = EVENT_REGISTRY['profile.completed'].idempotencyKey('member-1', { profile_updated_at: '2026-06-01T00:00:00Z' })
      const retryOfFirst = EVENT_REGISTRY['profile.completed'].idempotencyKey('member-1', { profile_updated_at: '2026-01-01T00:00:00Z' })
      expect(first).not.toBe(rescan)
      expect(first).toBe(retryOfFirst)
    })

    it('plan.edited has no idempotency key when no version was created', () => {
      const key = EVENT_REGISTRY['plan.edited'].idempotencyKey('member-1', {
        plan_id: 'plan-1',
        previous_version_id: null,
        new_version_id: null,
        change_source: 'trainer',
      })
      expect(key).toBeNull()
    })

    it('signal.updated has no registry default — the caller must always supply an explicit key', () => {
      const key = EVENT_REGISTRY['signal.updated'].idempotencyKey('member-1', {
        signal_id: 'signal-1',
        signal_type: 'recovery.concern',
        previous_severity: 'medium',
        new_severity: 'high',
      })
      expect(key).toBeNull()
    })

    it('intelligence.acknowledged has no registry default — the workflow row id is reused across transitions', () => {
      const key = EVENT_REGISTRY['intelligence.acknowledged'].idempotencyKey('member-1', {
        signal_id: 'signal-1',
        workflow_action_id: 'action-1',
      })
      expect(key).toBeNull()
    })

    it('memory.reinforced has no registry default — the memory row id is reused across reinforcements', () => {
      const key = EVENT_REGISTRY['memory.reinforced'].idempotencyKey('member-1', {
        memory_id: 'memory-1', memory_type: 'recovery_pattern', memory_key: 'recurring_poor_recovery',
      })
      expect(key).toBeNull()
    })

    it('memory.retired has a stable default (terminal — only ever fires once per memory)', () => {
      const key1 = EVENT_REGISTRY['memory.retired'].idempotencyKey('member-1', {
        memory_id: 'memory-1', memory_type: 'recovery_pattern', memory_key: 'recurring_poor_recovery',
      })
      const key2 = EVENT_REGISTRY['memory.retired'].idempotencyKey('member-1', {
        memory_id: 'memory-1', memory_type: 'recovery_pattern', memory_key: 'recurring_poor_recovery',
      })
      expect(key1).toBe(key2)
      expect(key1).not.toBeNull()
    })
  })
})
