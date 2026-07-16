import Link from 'next/link'
import Wordmark from '@/components/home-story/shared/Wordmark'

// Deliberately minimal — logo and login only. No Book Demo, How It Works,
// Intelligence or Platform links here: the visitor chooses a path (gym or
// individual) before anything else, so this nav must not pre-empt that
// choice the way the full HomeNav (used on /gyms, /book-demo, /individual)
// does.
export default function GatewayNav() {
  return (
    <header className="absolute top-0 left-0 right-0 z-20 px-4 sm:px-6 py-6">
      <nav className="max-w-6xl mx-auto flex items-center justify-between" aria-label="Primary">
        <Wordmark size="sm" />
        <Link
          href="/login"
          className="text-sm text-white/45 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded"
        >
          Login
        </Link>
      </nav>
    </header>
  )
}
