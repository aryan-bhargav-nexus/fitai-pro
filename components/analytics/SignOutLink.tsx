'use client'

import { trackLogoutAndRedirect } from '@/lib/analytics/client'

// Drop-in replacement for a plain `<a href="/auth/signout...">Sign out</a>`
// in server components — captures the Logout event before navigating away.
export default function SignOutLink({
  href = '/auth/signout',
  className,
  style,
  children,
}: {
  href?: string
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      className={className}
      style={style}
      onClick={(e) => {
        e.preventDefault()
        trackLogoutAndRedirect(href)
      }}
    >
      {children}
    </a>
  )
}
