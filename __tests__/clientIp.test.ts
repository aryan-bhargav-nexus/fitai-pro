import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { clientIp } from '@/lib/rate-limit'

// __tests__/clientIp.test.ts
// Regression coverage for the spoofable-X-Forwarded-For fix in
// lib/rate-limit.ts: only the value our own trusted edge (Vercel) actually
// appended may be used for rate limiting — never a client-supplied one.

function reqWithHeaders(headers: Record<string, string>) {
  return new NextRequest('http://localhost/api/test', { headers })
}

describe('clientIp', () => {
  it('ignores a client-spoofed leading x-forwarded-for entry and uses the last (trusted-edge) entry', () => {
    // Attacker sets x-forwarded-for: 1.2.3.4 before the request reaches our
    // edge; Vercel appends the real observed address as the last hop.
    const req = reqWithHeaders({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9' })
    expect(clientIp(req)).toBe('203.0.113.9')
  })

  it('uses the single trusted-proxy-appended entry when there is only one hop', () => {
    const req = reqWithHeaders({ 'x-forwarded-for': '203.0.113.9' })
    expect(clientIp(req)).toBe('203.0.113.9')
  })

  it('prefers x-real-ip (set directly by the trusted edge) over x-forwarded-for', () => {
    const req = reqWithHeaders({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '1.2.3.4, 203.0.113.9' })
    expect(clientIp(req)).toBe('203.0.113.9')
  })

  it('falls back to "unknown" for a direct local-development connection with no proxy headers', () => {
    const req = reqWithHeaders({})
    expect(clientIp(req)).toBe('unknown')
  })
})
