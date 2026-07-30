import { describe, it, expect } from 'vitest'
import { mulberry32, hashSeed, memberRng, randInt, randFloat, pick, pickWeighted, chance, clamp, shuffle } from '@/lib/demo/generator/rng'

describe('demo generator RNG', () => {
  it('mulberry32 is deterministic for a given seed', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    const seqA = Array.from({ length: 10 }, () => a())
    const seqB = Array.from({ length: 10 }, () => b())
    expect(seqA).toEqual(seqB)
  })

  it('mulberry32 produces different sequences for different seeds', () => {
    const a = mulberry32(1)
    const b = mulberry32(2)
    expect(a()).not.toBe(b())
  })

  it('hashSeed is deterministic', () => {
    expect(hashSeed('hello')).toBe(hashSeed('hello'))
    expect(hashSeed('hello')).not.toBe(hashSeed('world'))
  })

  it('memberRng gives the same stream for the same (seed, index) and a different one for a different index', () => {
    const r1 = memberRng('job-a', 5)
    const r2 = memberRng('job-a', 5)
    const r3 = memberRng('job-a', 6)
    expect(r1()).toBe(r2())
    expect(memberRng('job-a', 5)()).not.toBe(memberRng('job-a', 6)())
    void r3
  })

  it('randInt stays within [min, max] inclusive over many draws', () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 500; i++) {
      const v = randInt(rng, 3, 8)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(8)
      expect(Number.isInteger(v)).toBe(true)
    }
  })

  it('randFloat stays within range and respects decimal precision', () => {
    const rng = mulberry32(11)
    for (let i = 0; i < 200; i++) {
      const v = randFloat(rng, 10, 20, 1)
      expect(v).toBeGreaterThanOrEqual(10)
      expect(v).toBeLessThanOrEqual(20)
      expect(Math.round(v * 10)).toBeCloseTo(v * 10, 5)
    }
  })

  it('pick only returns items from the given list', () => {
    const rng = mulberry32(3)
    const items = ['a', 'b', 'c'] as const
    for (let i = 0; i < 50; i++) expect(items).toContain(pick(rng, items))
  })

  it('pickWeighted respects extreme weighting over many draws', () => {
    const rng = mulberry32(9)
    const items = [{ value: 'common', weight: 999 }, { value: 'rare', weight: 1 }]
    let commonCount = 0
    for (let i = 0; i < 1000; i++) if (pickWeighted(rng, items) === 'common') commonCount++
    expect(commonCount).toBeGreaterThan(950)
  })

  it('chance(1) always true and chance(0) always false', () => {
    const rng = mulberry32(13)
    for (let i = 0; i < 20; i++) {
      expect(chance(rng, 1)).toBe(true)
      expect(chance(rng, 0)).toBe(false)
    }
  })

  it('clamp bounds values correctly', () => {
    expect(clamp(5, 0, 10)).toBe(5)
    expect(clamp(-5, 0, 10)).toBe(0)
    expect(clamp(15, 0, 10)).toBe(10)
  })

  it('shuffle is a permutation (same elements, same length)', () => {
    const rng = mulberry32(21)
    const items = [1, 2, 3, 4, 5]
    const shuffled = shuffle(rng, items)
    expect(shuffled).toHaveLength(items.length)
    expect([...shuffled].sort()).toEqual([...items].sort())
  })
})
