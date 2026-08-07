import { redirect } from 'next/navigation'

// Legacy Individual-plan signup route — paused along with the rest of the
// public Individual product. Existing members still sign in at
// /individual/login.
export default function SignupPage() {
  redirect('/gyms')
}
