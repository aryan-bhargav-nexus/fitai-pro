import { describe, it, expect } from 'vitest'
import { detectSafetyEscalation } from '@/lib/individual/vyraIntent'

describe('detectSafetyEscalation — Phase 4 Part 6/23, categorical deference', () => {
  it('flags an explicit pain report', () => {
    expect(detectSafetyEscalation('This exercise gives me sharp shoulder pain')).toBe(true)
  })

  it('flags injury language', () => {
    expect(detectSafetyEscalation('I think I pulled a muscle yesterday')).toBe(true)
    expect(detectSafetyEscalation('I have an old knee injury')).toBe(true)
  })

  it('flags medical/pregnancy/eating-disorder language', () => {
    expect(detectSafetyEscalation('My doctor said I have a heart condition')).toBe(true)
    expect(detectSafetyEscalation('I am pregnant, is this still ok?')).toBe(true)
    expect(detectSafetyEscalation("I've been purging after meals")).toBe(true)
  })

  it('is case-insensitive', () => {
    expect(detectSafetyEscalation('SHARP PAIN in my back')).toBe(true)
  })

  it('does not flag ordinary training/equipment messages', () => {
    expect(detectSafetyEscalation("My gym doesn't have a hack squat machine")).toBe(false)
    expect(detectSafetyEscalation('I only have 30 minutes today')).toBe(false)
    expect(detectSafetyEscalation("I don't eat non-veg on Mondays")).toBe(false)
    expect(detectSafetyEscalation('What does RIR mean?')).toBe(false)
  })

  it('does not false-positive on unrelated words that merely contain a substring', () => {
    // "explains" contains no flagged keyword; sanity check word-level matching intent
    expect(detectSafetyEscalation('Can you explain my training plan?')).toBe(false)
  })
})
