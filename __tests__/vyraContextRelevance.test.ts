import { describe, it, expect } from 'vitest'
import { selectRelevantDomains } from '@/lib/vyra/contextRelevance'

// Phase 3C Part 3/4 — deterministic, keyword-based context-domain relevance.
// No LLM call. Uses the task's own worked examples directly.
describe('selectRelevantDomains — Phase 3C Part 3', () => {
  it('"How do I do Barbell Bench Press?" with an active exercise: workout/active domains relevant, nutrition/BCA not required', () => {
    const domains = selectRelevantDomains({ message: 'How do I do Barbell Bench Press?', hasActiveContext: true })
    expect(domains.has('active_exercise')).toBe(true)
    expect(domains.has('active_workout')).toBe(true)
    expect(domains.has('workout_plan')).toBe(true)
    expect(domains.has('nutrition_plan')).toBe(false)
    expect(domains.has('attendance')).toBe(false)
  })

  it('"Am I getting stronger?": training history relevant', () => {
    const domains = selectRelevantDomains({ message: 'Am I getting stronger?', hasActiveContext: false })
    expect(domains.has('training_history')).toBe(true)
    expect(domains.has('workout_plan')).toBe(true)
  })

  it('"What should I eat for dinner?": nutrition relevant, bench-press history not required', () => {
    const domains = selectRelevantDomains({ message: 'What should I eat for dinner?', hasActiveContext: false })
    expect(domains.has('nutrition_plan')).toBe(true)
  })

  it('a body-composition question selects the body_composition domain', () => {
    const domains = selectRelevantDomains({ message: 'How has my body fat changed since my last scan?', hasActiveContext: false })
    expect(domains.has('body_composition')).toBe(true)
  })

  it('profile and goals are always included regardless of the question', () => {
    const domains = selectRelevantDomains({ message: 'What does RIR mean?', hasActiveContext: false })
    expect(domains.has('profile')).toBe(true)
    expect(domains.has('goals')).toBe(true)
  })

  it('an active exercise is always relevant even for an unrelated-sounding message', () => {
    const domains = selectRelevantDomains({ message: 'hey', hasActiveContext: true })
    expect(domains.has('active_exercise')).toBe(true)
    expect(domains.has('active_workout')).toBe(true)
  })

  it('a fully ambiguous question with no active context errs toward a generous default rather than under-informing VYRA', () => {
    const domains = selectRelevantDomains({ message: 'hey', hasActiveContext: false })
    expect(domains.size).toBeGreaterThan(2)
  })

  it('a durable-preference intent adds the durable_memory domain even without an obvious keyword', () => {
    const domains = selectRelevantDomains({ message: 'ok', hasActiveContext: false, intent: 'durable_preference' })
    expect(domains.has('durable_memory')).toBe(true)
  })

  it('intent only ever adds domains, never removes what keywords already selected', () => {
    const withoutIntent = selectRelevantDomains({ message: 'What should I eat for dinner?', hasActiveContext: false })
    const withIntent = selectRelevantDomains({ message: 'What should I eat for dinner?', hasActiveContext: false, intent: 'workout_modification' })
    Array.from(withoutIntent).forEach(d => expect(withIntent.has(d)).toBe(true))
  })

  it('attendance/adherence keywords select training_history and attendance domains', () => {
    const domains = selectRelevantDomains({ message: 'How consistent has my attendance been lately?', hasActiveContext: false })
    expect(domains.has('attendance')).toBe(true)
  })
})
