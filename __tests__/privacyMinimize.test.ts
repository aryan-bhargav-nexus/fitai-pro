import { describe, it, expect } from 'vitest'
import { firstNameOnly } from '@/lib/privacy/minimize'
import { minimizeWebhookPayload } from '@/lib/razorpay'

describe('firstNameOnly', () => {
  it('returns the first token of a full name', () => {
    expect(firstNameOnly('Aryan Bhargav')).toBe('Aryan')
  })
  it('handles a single-word name', () => {
    expect(firstNameOnly('Aryan')).toBe('Aryan')
  })
  it('falls back to a neutral value for null/empty', () => {
    expect(firstNameOnly(null)).toBe('the member')
    expect(firstNameOnly(undefined)).toBe('the member')
    expect(firstNameOnly('   ')).toBe('the member')
  })
  it('collapses extra whitespace', () => {
    expect(firstNameOnly('  Aryan   Bhargav ')).toBe('Aryan')
  })
})

describe('minimizeWebhookPayload', () => {
  it('strips email/contact/phone at the top level', () => {
    const input = { id: 'sub_1', email: 'a@b.com', contact: '+919999999999', status: 'active' }
    expect(minimizeWebhookPayload(input)).toEqual({ id: 'sub_1', status: 'active' })
  })

  it('strips PII fields at nested levels (real Razorpay payload shape)', () => {
    const input = {
      event: 'subscription.charged',
      payload: {
        subscription: { entity: { id: 'sub_1', status: 'active', current_end: 123 } },
        payment: { entity: { id: 'pay_1', email: 'member@example.com', contact: '+911234567890', amount: 50000 } },
      },
    }
    const result = minimizeWebhookPayload(input) as any
    expect(result.payload.payment.entity.email).toBeUndefined()
    expect(result.payload.payment.entity.contact).toBeUndefined()
    expect(result.payload.payment.entity.id).toBe('pay_1')
    expect(result.payload.payment.entity.amount).toBe(50000)
    expect(result.payload.subscription.entity.status).toBe('active') // unrelated fields untouched
  })

  it('does not mutate the input', () => {
    const input = { email: 'a@b.com', id: 'x' }
    const copy = { ...input }
    minimizeWebhookPayload(input)
    expect(input).toEqual(copy)
  })

  it('handles arrays', () => {
    const input = { items: [{ email: 'a@b.com', id: 1 }, { email: 'c@d.com', id: 2 }] }
    const result = minimizeWebhookPayload(input) as any
    expect(result.items).toEqual([{ id: 1 }, { id: 2 }])
  })
})
