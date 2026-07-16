import Link from 'next/link'

// The gateway composition is logo + one sentence + two full-height panels —
// there is no room, or need, for a conventional header bar here (the logo
// now lives in that centered top block, in app/page.tsx, not here). This is
// just the one small account affordance a returning user needs, tucked in
// the corner so it never competes with the choice itself.
export default function GatewayNav() {
  return (
    <Link
      href="/login"
      className="absolute top-5 right-5 sm:top-6 sm:right-6 z-20 text-xs text-white/35 hover:text-white/70 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded"
    >
      Login
    </Link>
  )
}
