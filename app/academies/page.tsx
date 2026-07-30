import { redirect } from 'next/navigation'

// This standalone /academies URL is retired — academies are a Gym audience
// variant served through the main Gym product surface, not a separate
// marketing page.
export default function AcademiesPage() {
  redirect('/')
}
