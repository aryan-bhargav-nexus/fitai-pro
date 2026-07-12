import { describe, it, expect } from 'vitest'
import { MEMORY_TYPES, isKnownMemoryType } from '@/lib/memory/types'
import { MEMORY_REGISTRY, getMemoryDefinition, isKnownMemoryKey, SIGNAL_TYPE_TO_MEMORY_DEFINITION, PROFILE_FIELD_TO_MEMORY_DEFINITION } from '@/lib/memory/registry'
import { SIGNAL_TYPES } from '@/lib/signals/types'

describe('memory type registry', () => {
  it('has exactly the 7 approved memory types', () => {
    expect(MEMORY_TYPES).toHaveLength(7)
    expect(new Set(MEMORY_TYPES).size).toBe(7)
  })

  it('recognises an approved type and rejects an unknown one', () => {
    expect(isKnownMemoryType('recovery_pattern')).toBe(true)
    expect(isKnownMemoryType('churn_risk_pattern')).toBe(false)
    expect(isKnownMemoryType('')).toBe(false)
  })

  it('every registry entry has a stable canonical (memoryType, memoryKey) identity', () => {
    for (const def of Object.values(MEMORY_REGISTRY)) {
      expect(getMemoryDefinition(def.memoryType, def.memoryKey)).toBe(def)
      expect(isKnownMemoryKey(def.memoryType, def.memoryKey)).toBe(true)
    }
  })

  it('rejects an unknown memory key under a known type', () => {
    expect(isKnownMemoryKey('recovery_pattern', 'made_up_key')).toBe(false)
    expect(getMemoryDefinition('recovery_pattern', 'made_up_key')).toBeUndefined()
  })

  it('rejects a known key under the wrong type', () => {
    expect(isKnownMemoryKey('nutrition_behavior', 'recurring_poor_recovery')).toBe(false)
  })

  it('every signal-sourced definition declares a sourceSignalType that is one of the 10 approved Phase 3 signal types', () => {
    for (const def of Object.values(MEMORY_REGISTRY).filter(d => d.sourceType === 'member_signal')) {
      expect(def.sourceSignalType).toBeTruthy()
      expect((SIGNAL_TYPES as readonly string[])).toContain(def.sourceSignalType)
    }
  })

  it('every profile-sourced definition declares a sourceProfileField', () => {
    for (const def of Object.values(MEMORY_REGISTRY).filter(d => d.sourceType === 'profile')) {
      expect(def.sourceProfileField).toBeTruthy()
    }
  })

  it('maps every one of Phase 3s 10 signal types to at most one memory definition, and exactly 6 negative + 1 positive are mapped', () => {
    const mapped = Object.keys(SIGNAL_TYPE_TO_MEMORY_DEFINITION)
    expect(mapped.sort()).toEqual([
      'attendance.declining', 'attendance.inactive', 'bca.reassessment_overdue',
      'consistency.positive', 'energy.low', 'nutrition.adherence_low',
      'recovery.concern', 'soreness.high', 'workout.too_difficult', 'workout.too_easy',
    ].sort())
  })

  it('maps exactly the 4 approved profile fields', () => {
    expect(Object.keys(PROFILE_FIELD_TO_MEMORY_DEFINITION).sort()).toEqual(
      ['available_equipment', 'days_available', 'dietary_preference', 'primary_goal'].sort(),
    )
  })

  it('never maps a sensitive profile field (injury_history, medical_considerations, allergens) into memory', () => {
    const fields = Object.keys(PROFILE_FIELD_TO_MEMORY_DEFINITION)
    expect(fields).not.toContain('injury_history')
    expect(fields).not.toContain('medical_considerations')
    expect(fields).not.toContain('allergens')
    expect(fields).not.toContain('other_allergens')
  })

  it('workout_response too_difficult and too_easy are registered as mutual opposites', () => {
    const tooDifficult = getMemoryDefinition('workout_response', 'consistently_too_difficult')!
    const tooEasy = getMemoryDefinition('workout_response', 'consistently_too_easy')!
    expect(tooDifficult.opposingKeys).toContain('consistently_too_easy')
    expect(tooEasy.opposingKeys).toContain('consistently_too_difficult')
  })

  it('profile facts are supersedable; pattern memories are not', () => {
    for (const def of Object.values(MEMORY_REGISTRY)) {
      expect(def.supersedable).toBe(def.sourceType === 'profile')
    }
  })
})
