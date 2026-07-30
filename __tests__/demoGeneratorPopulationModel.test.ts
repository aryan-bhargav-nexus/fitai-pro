import { describe, it, expect } from 'vitest'
import { generateMemberSpec, generateMemberSpecs, MEMBER_CATEGORIES, type PopulationConfig } from '@/lib/demo/generator/populationModel'

const config: PopulationConfig = { historyDays: 30, emailDomain: 'demo-gen.vytal.test' }

describe('demo generator population model', () => {
  it('is deterministic for the same (seed, index, config)', () => {
    const a = generateMemberSpec('seed-1', 3, config)
    const b = generateMemberSpec('seed-1', 3, config)
    expect(a).toEqual(b)
  })

  it('produces a different spec for a different seed', () => {
    const a = generateMemberSpec('seed-1', 3, config)
    const b = generateMemberSpec('seed-2', 3, config)
    expect(a.email).not.toBe(b.email)
  })

  it('produces unique emails across a batch', () => {
    const specs = generateMemberSpecs('seed-batch', 0, 200, config)
    const emails = new Set(specs.map(s => s.email))
    expect(emails.size).toBe(specs.length)
  })

  it('keeps age within the realistic 18-72 band', () => {
    const specs = generateMemberSpecs('seed-age', 0, 300, config)
    for (const s of specs) {
      expect(s.age).toBeGreaterThanOrEqual(18)
      expect(s.age).toBeLessThanOrEqual(72)
    }
  })

  it('forceCategory pins every generated member to that category', () => {
    const specs = generateMemberSpecs('seed-force', 0, 30, { ...config, forceCategory: 'elite' })
    expect(specs.every(s => s.category === 'elite')).toBe(true)
  })

  it('produces every category across a large enough random sample', () => {
    const specs = generateMemberSpecs('seed-mix', 0, 1000, config)
    const seen = new Set(specs.map(s => s.category))
    for (const category of MEMBER_CATEGORIES) expect(seen.has(category)).toBe(true)
  })

  it('"new" members have a short membership window bounded by historyDays', () => {
    const specs = generateMemberSpecs('seed-new', 0, 200, { ...config, forceCategory: 'new' })
    for (const s of specs) expect(s.membershipStartDaysAgo).toBeLessThanOrEqual(config.historyDays)
  })

  it('elite members are always experienced (advanced)', () => {
    const specs = generateMemberSpecs('seed-elite', 0, 50, { ...config, forceCategory: 'elite' })
    expect(specs.every(s => s.experience === 'advanced')).toBe(true)
  })

  it('rehab members always report a rehab-relevant injury history', () => {
    const specs = generateMemberSpecs('seed-rehab', 0, 20, { ...config, forceCategory: 'rehab' })
    expect(specs.every(s => s.injuryHistory !== 'None reported')).toBe(true)
  })
})
