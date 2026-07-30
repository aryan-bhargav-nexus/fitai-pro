import { describe, it, expect } from 'vitest'
import { generateCheckinSeries } from '@/lib/demo/generator/checkinGenerator'
import { generateMemberSpec, type PopulationConfig } from '@/lib/demo/generator/populationModel'
import { memberRng } from '@/lib/demo/generator/rng'

const config: PopulationConfig = { historyDays: 90, emailDomain: 'demo-gen.vytal.test' }
const HISTORY_DAYS = 90

describe('demo generator check-in series', () => {
  it('nutrition_failure members consistently report poor nutrition adherence', () => {
    const spec = generateMemberSpec('chk-seed', 0, { ...config, forceCategory: 'nutrition_failure' })
    const entries = generateCheckinSeries(spec, HISTORY_DAYS, memberRng('chk-seed', 0))
    expect(entries.length).toBeGreaterThan(0)
    for (const e of entries) expect(e.raw.nutrition_adherence).toBeLessThanOrEqual(3)
  })

  it('elite members consistently report strong scores across dimensions', () => {
    const spec = generateMemberSpec('chk-seed', 1, { ...config, forceCategory: 'elite' })
    const entries = generateCheckinSeries(spec, HISTORY_DAYS, memberRng('chk-seed', 1))
    expect(entries.length).toBeGreaterThan(0)
    for (const e of entries) {
      expect(e.raw.energy).toBeGreaterThanOrEqual(4)
      expect(e.raw.recovery).toBeGreaterThanOrEqual(4)
    }
  })

  it('a declining member reports worse average energy in the recent half than the older half', () => {
    const spec = generateMemberSpec('chk-seed', 2, { ...config, forceCategory: 'declining' })
    const entries = generateCheckinSeries(spec, HISTORY_DAYS, memberRng('chk-seed', 2))
    expect(entries.length).toBeGreaterThan(2)
    // entries are sorted descending by daysAgo, so the FIRST half of the
    // array (largest daysAgo) is the older half and the back half is the
    // most recent — average across each half rather than comparing single
    // jittered samples, which would be flaky.
    const mid = Math.floor(entries.length / 2)
    const olderAvg = entries.slice(0, mid).reduce((s, e) => s + e.raw.energy, 0) / mid
    const recentAvg = entries.slice(mid).reduce((s, e) => s + e.raw.energy, 0) / (entries.length - mid)
    expect(recentAvg).toBeLessThan(olderAvg)
  })

  it('inactive/new members produce far fewer entries than consistent members', () => {
    const inactiveSpec = generateMemberSpec('chk-seed', 3, { ...config, forceCategory: 'inactive' })
    const consistentSpec = generateMemberSpec('chk-seed', 4, { ...config, forceCategory: 'consistent' })
    const inactive = generateCheckinSeries(inactiveSpec, HISTORY_DAYS, memberRng('chk-seed', 3))
    const consistent = generateCheckinSeries(consistentSpec, HISTORY_DAYS, memberRng('chk-seed', 4))
    expect(inactive.length).toBeLessThan(consistent.length)
  })

  it('every raw answer is a valid 1-5 scale value', () => {
    const spec = generateMemberSpec('chk-seed', 5, { ...config, forceCategory: 'consistent' })
    const entries = generateCheckinSeries(spec, HISTORY_DAYS, memberRng('chk-seed', 5))
    for (const e of entries) {
      for (const v of Object.values(e.raw)) {
        expect(v).toBeGreaterThanOrEqual(1)
        expect(v).toBeLessThanOrEqual(5)
      }
    }
  })

  it('entries are sorted most-recent-first (descending daysAgo)', () => {
    const spec = generateMemberSpec('chk-seed', 6, { ...config, forceCategory: 'consistent' })
    const entries = generateCheckinSeries(spec, HISTORY_DAYS, memberRng('chk-seed', 6))
    for (let i = 1; i < entries.length; i++) expect(entries[i].daysAgo).toBeLessThanOrEqual(entries[i - 1].daysAgo)
  })
})
