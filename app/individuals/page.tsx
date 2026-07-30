import { redirect } from 'next/navigation'

// This specific plural-form URL is retired — the real Individual product
// marketing site lives at /individual (singular), not here. Not a sign
// Individual itself is gone; only this old route.
export default function IndividualsPage() {
  redirect('/')
}
