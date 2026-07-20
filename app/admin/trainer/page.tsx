import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getAdminProductAccess } from '@/lib/identity/adminContext'

// Vytal — Phase 6.6 Part 15/24. Honest, minimal Trainer admin context.
// Per the explicit instruction not to build a fake dashboard: there is no
// dedicated Trainer-product admin surface in this codebase today (Phase
// 6.5's audit found the Trainer product itself reuses the Gym dashboard
// wholesale) — this page states that plainly and links to the one place
// that actually shows Trainer-audience data today (the existing Gym admin
// dashboard's org list, filterable by type).
export default async function AdminTrainerPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await getAdminProductAccess(supabase, user.id)
  if (!access.trainer) redirect('/login')

  const service = createServiceClient()
  const { count } = await service.from('gyms').select('*', { count: 'exact', head: true }).eq('type', 'trainer')

  return (
    <div className="min-h-screen px-6 py-16" style={{ background: '#000' }}>
      <div className="max-w-xl mx-auto">
        <Link href="/admin/products" className="text-white/40 hover:text-white text-sm">← All products</Link>
        <h1 className="font-syne font-black text-2xl text-white mt-6 mb-2">Vytal for Personal Trainers — Admin</h1>
        <p className="text-white/40 text-sm mb-8">
          There is no dedicated Trainer admin dashboard yet — the Trainer product currently runs on the
          same underlying Gym-dashboard infrastructure (Phase 6.5 audit). This is a real, honest
          placeholder, not a built-out admin surface.
        </p>

        <div className="rounded-2xl p-6 mb-6" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
          <div className="text-white/40 text-xs uppercase tracking-widest mb-1">Trainer practices (organisations)</div>
          <div className="text-white font-syne font-black text-3xl">{count ?? 0}</div>
        </div>

        <Link href="/admin" className="text-sm underline" style={{ color: '#60A5FA' }}>
          View all organisations in the Gym admin dashboard →
        </Link>
      </div>
    </div>
  )
}
