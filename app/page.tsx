import { redirect } from 'next/navigation'

// Vytal is now positioned as a single Gym Intelligence Platform — the
// gateway chooser (Gym vs Individual) is retired. `/gyms` is the canonical
// homepage; every visitor to `/` lands there directly, no intermediate
// choice screen.
export default function HomePage() {
  redirect('/gyms')
}
