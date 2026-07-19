import Link from 'next/link'

interface BackToVytalProps {
  /** Where "back" actually goes. Defaults to the main gateway. */
  href?: string
  label?: string
  className?: string
}

// Every public authentication screen must have a visible, subtle way back to
// the main site — Phase 1 Part 4 of the Vytal Individual separation. No auth
// flow should ever trap a person with no way out but to complete it.
export default function BackToVytal({ href = '/', label = 'Back to Vytal', className = '' }: BackToVytalProps) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 text-xs text-white/35 hover:text-white/70 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded ${className}`}
    >
      <span aria-hidden="true">←</span> {label}
    </Link>
  )
}
