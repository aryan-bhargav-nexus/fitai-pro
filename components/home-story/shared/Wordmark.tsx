import Link from 'next/link'

interface WordmarkProps {
  /** Pass null to render the mark without a wrapping link (e.g. inside a link that already wraps it). */
  href?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<WordmarkProps['size']>, string> = {
  sm: 'text-xl sm:text-2xl',
  md: 'text-2xl sm:text-3xl',
  lg: 'text-3xl sm:text-4xl',
}

// Vytal has no SVG brand-mark asset yet (see the Phase 1 report's
// "Logo / Wordmark Status") — this is the one reusable text-based wordmark
// every new home-story surface should import, so the day a real SVG asset
// exists there is exactly one place to swap it in.
export default function Wordmark({ href = '/', size = 'md', className = '' }: WordmarkProps) {
  const mark = (
    <span
      className={`font-syne font-black ${SIZE_CLASSES[size]} ${className}`}
      style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
    >
      Vytal
    </span>
  )
  if (!href) return mark
  return (
    <Link href={href} aria-label="Vytal home" className="rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6]">
      {mark}
    </Link>
  )
}
