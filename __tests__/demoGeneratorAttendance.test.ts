import { describe, it, expect } from 'vitest'
import { generateAttendanceDays } from '@/lib/demo/generator/attendanceGenerator'
import { generateMemberSpec, type PopulationConfig } from '@/lib/demo/generator/populationModel'
import { memberRng } from '@/lib/demo/generator/rng'

const config: PopulationConfig = { historyDays: 90, emailDomain: 'demo-gen.vytal.test' }
const HISTORY_DAYS = 90

function weekdayOf(daysAgo: number): number {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).getDay()
}

describe('demo generator attendance patterns', () => {
  it('weekend_only members only ever attend on Saturday or Sunday', () => {
    const spec = generateMemberSpec('att-seed', 0, { ...config, forceCategory: 'weekend_only' })
    const days = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('att-seed', 0))
    expect(days.length).toBeGreaterThan(0)
    for (const d of days) expect([0, 6]).toContain(weekdayOf(d))
  })

  it('inactive members have no attendance in the most recent quarter of the window', () => {
    const spec = generateMemberSpec('att-seed', 1, { ...config, forceCategory: 'inactive' })
    const days = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('att-seed', 1))
    const recentCutoff = HISTORY_DAYS * 0.25
    expect(days.some(d => d < recentCutoff)).toBe(false)
  })

  it('declining members attend less in the most recent half than the earlier half', () => {
    const spec = generateMemberSpec('att-seed', 2, { ...config, forceCategory: 'declining' })
    const days = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('att-seed', 2))
    const recent = days.filter(d => d < HISTORY_DAYS / 2).length
    const previous = days.filter(d => d >= HISTORY_DAYS / 2).length
    expect(recent).toBeLessThan(previous)
  })

  it('elite members attend noticeably more often than rehab members', () => {
    const eliteSpec = generateMemberSpec('att-seed', 3, { ...config, forceCategory: 'elite' })
    const rehabSpec = generateMemberSpec('att-seed', 4, { ...config, forceCategory: 'rehab' })
    const eliteDays = generateAttendanceDays(eliteSpec, HISTORY_DAYS, memberRng('att-seed', 3))
    const rehabDays = generateAttendanceDays(rehabSpec, HISTORY_DAYS, memberRng('att-seed', 4))
    expect(eliteDays.length).toBeGreaterThan(rehabDays.length)
  })

  it('"new" members only attend near the end of the window', () => {
    const spec = generateMemberSpec('att-seed', 5, { ...config, forceCategory: 'new' })
    const days = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('att-seed', 5))
    for (const d of days) expect(d).toBeLessThan(HISTORY_DAYS * 0.2)
  })

  it('returns unique, sorted-descending day offsets within [0, historyDays)', () => {
    const spec = generateMemberSpec('att-seed', 6, { ...config, forceCategory: 'consistent' })
    const days = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('att-seed', 6))
    expect(new Set(days).size).toBe(days.length)
    for (const d of days) { expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(HISTORY_DAYS) }
    for (let i = 1; i < days.length; i++) expect(days[i]).toBeLessThan(days[i - 1])
  })
})
