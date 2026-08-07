import { redirect } from 'next/navigation'

// Retired plural-form URL — Individual is a paused public product, so this
// (like /individual itself) now sends visitors straight to the canonical
// gym experience.
export default function IndividualsPage() {
  redirect('/gyms')
}
