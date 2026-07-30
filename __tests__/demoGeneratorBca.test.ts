import { describe, it, expect } from 'vitest'
import { generateBcaSeries } from '@/lib/demo/generator/bcaGenerator'
import { INBODY_METRIC_BOUNDS } from '@/lib/services/bcaExtraction'
import { generateMemberSpec, type PopulationConfig } from '@/lib/demo/generator/populationModel'
import { memberRng } from '@/lib/demo/generator/rng'

const config: PopulationConfig = { historyDays: 90, emailDomain: 'demo-gen.vytal.test' }

function specFor(category: PopulationConfig['forceCategory'], index = 0) {
  return generateMemberSpec('bca-seed', index, { ...config, forceCategory: category })
}

describe('demo generator BCA series', () => {
  it('every numeric metric respects the production plausibility bounds', () => {
    const spec = specFor('consistent')
    const scans = generateBcaSeries(spec, 5, 90, memberRng('bca-seed', 0))
    for (const scan of scans) {
      for (const [key, bounds] of Object.entries(INBODY_METRIC_BOUNDS)) {
        const value = (scan as unknown as Record<string, number | null>)[key]
        if (value === null || value === undefined) continue
        expect(value).toBeGreaterThanOrEqual(bounds.min)
        expect(value).toBeLessThanOrEqual(bounds.max)
      }
    }
  })

  it('caps "new" members to exactly one scan regardless of requested count', () => {
    const spec = specFor('new')
    const scans = generateBcaSeries(spec, 5, 90, memberRng('bca-seed', 0))
    expect(scans).toHaveLength(1)
  })

  it('produces the requested scan count (clamped to 1-5) for other categories', () => {
    const spec = specFor('consistent')
    expect(generateBcaSeries(spec, 3, 90, memberRng('bca-seed', 1))).toHaveLength(3)
    expect(generateBcaSeries(spec, 8, 90, memberRng('bca-seed', 2))).toHaveLength(5)
    expect(generateBcaSeries(spec, 0, 90, memberRng('bca-seed', 3))).toHaveLength(1)
  })

  it('scans are ordered oldest to newest with strictly decreasing daysAgo', () => {
    const spec = specFor('consistent')
    const scans = generateBcaSeries(spec, 5, 90, memberRng('bca-seed', 4))
    for (let i = 1; i < scans.length; i++) expect(scans[i].daysAgo).toBeLessThan(scans[i - 1].daysAgo)
  })

  it('an elite member trends toward LOWER body fat over the series (oldest > newest)', () => {
    const spec = specFor('elite')
    const scans = generateBcaSeries(spec, 5, 90, memberRng('bca-seed', 5))
    const first = scans[0].body_fat_percentage
    const last = scans[scans.length - 1].body_fat_percentage
    expect(first).not.toBeNull()
    expect(last).not.toBeNull()
    expect(last as number).toBeLessThan(first as number)
  })

  it('a declining member trends toward HIGHER body fat over the series (oldest < newest)', () => {
    const spec = specFor('declining')
    const scans = generateBcaSeries(spec, 5, 90, memberRng('bca-seed', 6))
    const first = scans[0].body_fat_percentage as number
    const last = scans[scans.length - 1].body_fat_percentage as number
    expect(last).toBeGreaterThan(first)
  })

  it('bmi is internally consistent with the reported weight and the member\'s height', () => {
    const spec = specFor('consistent')
    const scans = generateBcaSeries(spec, 3, 90, memberRng('bca-seed', 7))
    for (const scan of scans) {
      if (scan.weight_kg == null || scan.bmi == null) continue
      const heightM = spec.heightCm / 100
      const expectedBmi = scan.weight_kg / (heightM * heightM)
      expect(Math.abs(scan.bmi - expectedBmi)).toBeLessThan(1)
    }
  })
})
