import { describe, it, expect } from 'vitest'
import { isAuthorizedCronRequest } from '@/lib/individual/cronAuth'

describe('isAuthorizedCronRequest — Phase 7 Part 4', () => {
  it('authorizes Vercel Cron\'s real invocation shape: Authorization: Bearer <CRON_SECRET>', () => {
    expect(isAuthorizedCronRequest({ authorization: 'Bearer s3cr3t', xCronSecret: null }, 's3cr3t')).toBe(true)
  })

  it('authorizes the legacy manual x-cron-secret header for non-Vercel/manual invocation', () => {
    expect(isAuthorizedCronRequest({ authorization: null, xCronSecret: 's3cr3t' }, 's3cr3t')).toBe(true)
  })

  it('rejects a request with neither header', () => {
    expect(isAuthorizedCronRequest({ authorization: null, xCronSecret: null }, 's3cr3t')).toBe(false)
  })

  it('rejects a wrong bearer token', () => {
    expect(isAuthorizedCronRequest({ authorization: 'Bearer wrong', xCronSecret: null }, 's3cr3t')).toBe(false)
  })

  it('rejects a wrong x-cron-secret value', () => {
    expect(isAuthorizedCronRequest({ authorization: null, xCronSecret: 'wrong' }, 's3cr3t')).toBe(false)
  })

  it('rejects the raw secret sent without the "Bearer " prefix — must match the exact header Vercel sends', () => {
    expect(isAuthorizedCronRequest({ authorization: 's3cr3t', xCronSecret: null }, 's3cr3t')).toBe(false)
  })

  it('never authorizes anything when CRON_SECRET itself is unset — an unset secret must never mean "allow all"', () => {
    expect(isAuthorizedCronRequest({ authorization: 'Bearer anything', xCronSecret: 'anything' }, undefined)).toBe(false)
    expect(isAuthorizedCronRequest({ authorization: 'Bearer anything', xCronSecret: 'anything' }, null)).toBe(false)
    expect(isAuthorizedCronRequest({ authorization: 'Bearer ', xCronSecret: '' }, '')).toBe(false)
  })
})
