import { describe, it, expect } from 'vitest'
import { resolveNextDay } from '@/lib/workout/nextDay'

const DAYS = [
  { day: 'Day 1', focus: 'Push' },
  { day: 'Day 2', focus: 'Pull' },
  { day: 'Day 3', focus: 'Legs' },
]

describe('resolveNextDay — Phase 4B Home "up next" hero', () => {
  it('returns the first day when there is no completed history', () => {
    expect(resolveNextDay(DAYS, null)).toEqual(DAYS[0])
    expect(resolveNextDay(DAYS, undefined)).toEqual(DAYS[0])
  })

  it('returns the first day when the most recent session was abandoned, not completed', () => {
    expect(resolveNextDay(DAYS, { source_day_label: 'Day 2', status: 'abandoned' })).toEqual(DAYS[0])
  })

  it('returns the day after the last completed day', () => {
    expect(resolveNextDay(DAYS, { source_day_label: 'Day 1', status: 'completed' })).toEqual(DAYS[1])
    expect(resolveNextDay(DAYS, { source_day_label: 'Day 2', status: 'completed' })).toEqual(DAYS[2])
  })

  it('wraps around to the first day after the last one in the split', () => {
    expect(resolveNextDay(DAYS, { source_day_label: 'Day 3', status: 'completed' })).toEqual(DAYS[0])
  })

  it('falls back to the first day if the last session\'s day label is not in the current plan (e.g. plan was regenerated)', () => {
    expect(resolveNextDay(DAYS, { source_day_label: 'Some Old Day', status: 'completed' })).toEqual(DAYS[0])
  })

  it('returns null for an empty plan — never fabricates a day', () => {
    expect(resolveNextDay([], { source_day_label: 'Day 1', status: 'completed' })).toBeNull()
  })
})
