import { describe, it, expect } from 'vitest'
import { buildVyraSystemPrompt, CORE_VYRA_IDENTITY } from '@/lib/vyra/prompt'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'

// Phase 3A Part 8/21 — the shared prompt foundation must layer correctly:
// one core identity for both products, a product-specific layer, an
// accurate capabilities statement, and (when supplied) the context section
// always appended — never conditionally dropped the way the pre-Phase-3A
// Gym route's chatWithAI call could silently drop member context.
describe('buildVyraSystemPrompt — Phase 3A', () => {
  it('both products include the shared core identity verbatim', () => {
    const individual = buildVyraSystemPrompt({ product: 'individual', capabilities: getVyraCapabilities('individual') })
    const gym = buildVyraSystemPrompt({ product: 'gym', capabilities: getVyraCapabilities('gym') })
    expect(individual).toContain(CORE_VYRA_IDENTITY)
    expect(gym).toContain(CORE_VYRA_IDENTITY)
  })

  it('individual prompt states the VYRA name and never claims Gym-only capabilities are denied', () => {
    const prompt = buildVyraSystemPrompt({ product: 'individual', capabilities: getVyraCapabilities('individual') })
    expect(prompt).toContain('VYRA')
    expect(prompt).not.toContain('You cannot modify')
  })

  it('gym prompt explicitly states it cannot modify the plan (capability denial, not silent omission)', () => {
    const prompt = buildVyraSystemPrompt({ product: 'gym', capabilities: getVyraCapabilities('gym') })
    expect(prompt).toContain('cannot modify')
  })

  it('gym prompt uses the admin-editable override when supplied, without dropping the core identity', () => {
    const prompt = buildVyraSystemPrompt({
      product: 'gym',
      capabilities: getVyraCapabilities('gym'),
      adminOverride: 'You are Chad, this gym\'s enthusiastic AI hype-man.',
    })
    expect(prompt).toContain('Chad')
    expect(prompt).toContain(CORE_VYRA_IDENTITY)
  })

  it('context, when supplied, is always appended — never silently dropped', () => {
    const prompt = buildVyraSystemPrompt({
      product: 'gym',
      capabilities: getVyraCapabilities('gym'),
      adminOverride: 'A fully custom admin persona that replaces nothing else.',
      contextText: 'Name: Test Member\nGoal: fat_loss',
    })
    expect(prompt).toContain('Test Member')
    expect(prompt).toContain("Person's context:")
  })

  it('individual and gym prompts never cross-contaminate product-specific framing', () => {
    const individual = buildVyraSystemPrompt({ product: 'individual', capabilities: getVyraCapabilities('individual') })
    const gym = buildVyraSystemPrompt({ product: 'gym', capabilities: getVyraCapabilities('gym') })
    expect(individual).not.toContain("their gym's AI Trainer")
    expect(gym).not.toContain('Vytal Individual')
  })
})
