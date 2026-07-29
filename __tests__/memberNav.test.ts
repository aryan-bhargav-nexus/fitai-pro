import { describe, it, expect } from 'vitest'
import { isNavItemActive } from '@/lib/member/nav'

describe('isNavItemActive — Phase 4B shared MemberNavigation', () => {
  it('the root destination only matches its exact pathname', () => {
    expect(isNavItemActive('/member-dashboard', '/member-dashboard', '/member-dashboard')).toBe(true)
    expect(isNavItemActive('/member-dashboard', '/member-dashboard/training', '/member-dashboard')).toBe(false)
  })

  it('non-root destinations match their own path and nested paths', () => {
    expect(isNavItemActive('/member-dashboard/training', '/member-dashboard/training', '/member-dashboard')).toBe(true)
    expect(isNavItemActive('/member-dashboard/history', '/member-dashboard/history/abc123', '/member-dashboard')).toBe(true)
  })

  it('does not false-positive on a sibling path sharing a prefix', () => {
    expect(isNavItemActive('/member-dashboard/training', '/member-dashboard/training-extra', '/member-dashboard')).toBe(false)
  })

  it('same rule holds for the Individual shell\'s routes', () => {
    expect(isNavItemActive('/individual/app', '/individual/app', '/individual/app')).toBe(true)
    expect(isNavItemActive('/individual/app', '/individual/app/training', '/individual/app')).toBe(false)
    expect(isNavItemActive('/individual/app/training', '/individual/app/training/history', '/individual/app')).toBe(true)
  })
})
