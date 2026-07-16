import Link from 'next/link'
import Wordmark from '@/components/home-story/shared/Wordmark'

// Deliberately minimal — logo, Platform, About and Login. No Book Demo,
// How It Works, Intelligence or For Gyms here: those are gym-specific and
// belong one decision deeper, inside the HomeNav used at /gyms, /book-demo
// and /individual. "Platform" scrolls to this page's own choice section
// rather than linking out — the gateway doesn't need a separate page to
// explain the platform, it IS the platform explanation.
export default function GatewayNav() {
  return (
    <header className="absolute top-0 left-0 right-0 z-20 px-4 sm:px-6 py-6">
      <nav className="max-w-6xl mx-auto flex items-center justify-between" aria-label="Primary">
        <Wordmark size="sm" />
        <div className="flex items-center gap-6 sm:gap-8">
          <a
            href="#choose"
            className="text-sm text-white/45 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded"
          >
            Platform
          </a>
          <Link
            href="/about"
            className="text-sm text-white/45 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded"
          >
            About
          </Link>
          <Link
            href="/login"
            className="text-sm text-white/45 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded"
          >
            Login
          </Link>
        </div>
      </nav>
    </header>
  )
}
