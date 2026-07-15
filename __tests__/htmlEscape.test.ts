import { describe, it, expect } from 'vitest'
import { escapeHtml } from '@/lib/html-escape'

// __tests__/htmlEscape.test.ts
// Regression coverage for the HTML email injection fix: every
// user-controlled value interpolated into an outbound email template must
// be passed through escapeHtml() first.

describe('escapeHtml', () => {
  it('escapes basic HTML tags', () => {
    expect(escapeHtml('<b>bold</b>')).toBe('&lt;b&gt;bold&lt;/b&gt;')
  })

  it('escapes script tags so they cannot execute', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('escapes quoted attribute payloads (both quote styles)', () => {
    expect(escapeHtml(`"><img src=x onerror=alert(1)>`)).toBe('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;')
    expect(escapeHtml(`'onmouseover='alert(1)`)).toBe('&#39;onmouseover=&#39;alert(1)')
  })

  it('escapes injected links so they cannot render as clickable anchors', () => {
    expect(escapeHtml('<a href="https://evil.example/phish">Sign in</a>'))
      .toBe('&lt;a href=&quot;https://evil.example/phish&quot;&gt;Sign in&lt;/a&gt;')
  })

  it('passes unicode content through unchanged (no double-encoding, no corruption)', () => {
    expect(escapeHtml('José — 日本語 — 🚀')).toBe('José — 日本語 — 🚀')
  })

  it('escapes "&" first so entities are not double-encoded', () => {
    expect(escapeHtml('Tom & Jerry <3')).toBe('Tom &amp; Jerry &lt;3')
  })

  it('coerces non-string values via String() before escaping', () => {
    expect(escapeHtml(null)).toBe('null')
    expect(escapeHtml(42)).toBe('42')
  })
})
