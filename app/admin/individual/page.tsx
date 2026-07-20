import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getAdminProductAccess } from '@/lib/identity/adminContext'

// Vytal — Phase 6.6 Part 15/24. Honest, minimal Individual admin context.
// No dedicated cross-user Individual admin dashboard exists in this
// codebase — this page states that plainly rather than implying one does,
// and surfaces the small set of real, read-only counts that are cheap and
// safe to show today.
export default async function AdminIndividualPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await getAdminProductAccess(supabase, user.id)
  if (!access.individual) redirect('/login')

  const service = createServiceClient()
  const [{ count: totalIndividuals }, { count: trialing }, { count: active }] = await Promise.all([
    service.from('profiles').select('*', { count: 'exact', head: true }).eq('audience', 'individual'),
    service.from('profiles').select('*', { count: 'exact', head: true }).eq('audience', 'individual').eq('subscription_status', 'trialing'),
    service.from('profiles').select('*', { count: 'exact', head: true }).eq('audience', 'individual').eq('subscription_status', 'active'),
  ])

  return (
    <div className="min-h-screen px-6 py-16" style={{ background: '#000' }}>
      <div className="max-w-xl mx-auto">
        <Link href="/admin/products" className="text-white/40 hover:text-white text-sm">← All products</Link>
        <h1 className="font-syne font-black text-2xl text-white mt-6 mb-2">Vytal Individual — Admin</h1>
        <p className="text-white/40 text-sm mb-8">
          There is no dedicated Individual admin dashboard yet. This page shows the small set of
          real, read-only figures available today, honestly, rather than a built-out admin surface.
        </p>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl p-5" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
            <div className="text-white/40 text-[11px] uppercase tracking-widest mb-1">Individual profiles</div>
            <div className="text-white font-syne font-black text-2xl">{totalIndividuals ?? 0}</div>
          </div>
          <div className="rounded-2xl p-5" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
            <div className="text-white/40 text-[11px] uppercase tracking-widest mb-1">Trialing</div>
            <div className="text-white font-syne font-black text-2xl">{trialing ?? 0}</div>
          </div>
          <div className="rounded-2xl p-5" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
            <div className="text-white/40 text-[11px] uppercase tracking-widest mb-1">Active</div>
            <div className="text-white font-syne font-black text-2xl">{active ?? 0}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
