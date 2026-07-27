import { describe, it, expect } from 'vitest'
import { detectSafetyEscalation, SAFETY_KEYWORDS } from '@/lib/vyra/safety'

// Phase 3A Part 14/21 — the merged safety-keyword detector must be a strict
// superset of what BOTH products' original, independently-maintained lists
// caught. No regression for either product's existing coverage, plus the
// terms the other product's list had that this one didn't.
describe('detectSafetyEscalation — Phase 3A shared safety detector', () => {
  it('still catches everything Individual VYRA\'s original list caught', () => {
    const individualPositives = [
      'This exercise gives me sharp shoulder pain',
      'I think I pulled a muscle yesterday',
      'I have an old knee injury',
      'My doctor said I have a heart condition',
      'I am pregnant, is this still ok?',
      "I've been purging after meals",
      'SHARP PAIN in my back',
    ]
    for (const msg of individualPositives) expect(detectSafetyEscalation(msg)).toBe(true)
  })

  it('still catches everything Gym\'s original Level-3 list caught', () => {
    const gymPositives = [
      'I have a broken toe',
      'I think I have a fracture',
      'My family has a history of cancer',
      'I was diagnosed with diabetes',
      'I have a disability that affects my mobility',
      'I take medication for this',
    ]
    for (const msg of gymPositives) expect(detectSafetyEscalation(msg)).toBe(true)
  })

  it('does not flag ordinary fitness/nutrition questions (no false positives from the merge)', () => {
    const negatives = [
      "My gym doesn't have a hack squat machine",
      'I only have 30 minutes today',
      "I don't eat non-veg on Mondays",
      'What does RIR mean?',
      'Can you explain my training plan?',
    ]
    for (const msg of negatives) expect(detectSafetyEscalation(msg)).toBe(false)
  })

  it('is case-insensitive', () => {
    expect(detectSafetyEscalation('I HAVE A FRACTURE')).toBe(true)
  })

  it('the merged list has no duplicate entries', () => {
    expect(new Set(SAFETY_KEYWORDS).size).toBe(SAFETY_KEYWORDS.length)
  })
})
