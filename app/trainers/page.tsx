import { redirect } from 'next/navigation'

// Vytal for Personal Trainers is paused as a public product — Vytal is
// positioned as a single Gym Intelligence Platform only. The marketing
// experience below stays in the codebase (components/trainers/**) but is no
// longer reachable from any public entry point; this route permanently
// sends visitors to the canonical gym experience instead.
export default function TrainersPage() {
  redirect('/gyms')
}
