import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { neutral } from '@/lib/design/primitives'

interface AvatarProps {
  src?: string | null
  name?: string
  size?: 'sm' | 'md' | 'lg'
  context?: ThemeContext
  className?: string
}

const SIZE = { sm: 'h-7 w-7 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' } as const

function initials(name?: string): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

// Vytal OS Phase 0 — image avatar with an initials fallback (no image /
// image fails to load), the shape every member/trainer/gym-owner identity
// chip across the app already reimplements inline.
export default function Avatar({ src, name, size = 'md', context = 'individual', className }: AvatarProps) {
  const tokens = resolveTokens(context)

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name ? `${name}'s avatar` : 'Avatar'}
        className={clsx('shrink-0 rounded-full object-cover', SIZE[size], className)}
      />
    )
  }

  return (
    <div
      role="img"
      aria-label={name ? `${name}'s avatar` : 'Avatar'}
      className={clsx('flex shrink-0 items-center justify-center rounded-full font-semibold', SIZE[size], className)}
      style={{ background: tokens.accentGradient, color: neutral[0] }}
    >
      {initials(name)}
    </div>
  )
}
