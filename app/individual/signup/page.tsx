import { redirect } from 'next/navigation'

// New Vytal Individual signups are paused — Vytal only takes new signups
// through the Gym platform now. Existing Individual members still sign in
// at /individual/login; this route just no longer creates new accounts.
export default function IndividualSignupPage() {
  redirect('/gyms')
}
