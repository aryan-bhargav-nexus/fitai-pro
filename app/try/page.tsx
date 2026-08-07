import { redirect } from 'next/navigation'

// The free-preview signup for Vytal Individual is paused along with the
// rest of the public Individual product. Existing members still sign in at
// /individual/login.
export default function TryFreePage() {
  redirect('/gyms')
}
