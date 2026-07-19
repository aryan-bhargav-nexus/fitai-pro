import { describe, it, expect } from 'vitest'
import { getActiveBlock } from '@/lib/individual/splitLogic'

const ACTIVATION = '2026-01-01T00:00:00.000Z'
const dayOffset = (days: number) => new Date(new Date(ACTIVATION).getTime() + days * 86_400_000)

describe('getActiveBlock — Phase 3 Part 5, deterministic Split A/B logic', () => {
  it('day 0 (activation moment) is Split A, week 1', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(0))
    expect(status.block).toBe('A')
    expect(status.weekNumber).toBe(1)
  })

  it('day 6 is still week 1 — Split A', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(6))
    expect(status.block).toBe('A')
    expect(status.weekNumber).toBe(1)
  })

  it('day 7 rolls into week 2 — still Split A', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(7))
    expect(status.block).toBe('A')
    expect(status.weekNumber).toBe(2)
  })

  it('day 13 is the last day of week 2 — still Split A', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(13))
    expect(status.block).toBe('A')
    expect(status.weekNumber).toBe(2)
  })

  it('day 14 rolls into week 3 — Split B begins', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(14))
    expect(status.block).toBe('B')
    expect(status.weekNumber).toBe(3)
  })

  it('day 27 is the last day of week 4 — still Split B', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(27))
    expect(status.block).toBe('B')
    expect(status.weekNumber).toBe(4)
  })

  it('day 28 rolls into week 5 — block is complete, not an infinite loop', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(28))
    expect(status.block).toBe('complete')
    expect(status.weekNumber).toBe(5)
  })

  it('stays complete far into the future, never re-entering A or B', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(90))
    expect(status.block).toBe('complete')
  })

  it('clamps to day 0 if "now" is somehow before activation (defensive)', () => {
    const status = getActiveBlock(ACTIVATION, dayOffset(-5))
    expect(status.daysSinceActivation).toBe(0)
    expect(status.block).toBe('A')
  })

  it('label matches the exact suggested UI copy', () => {
    expect(getActiveBlock(ACTIVATION, dayOffset(0)).label).toBe('Current block: Split A — Weeks 1–2')
    expect(getActiveBlock(ACTIVATION, dayOffset(14)).label).toBe('Current block: Split B — Weeks 3–4')
  })
})
