import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getAdminProductAccess, hasAnyAdminAccess } from '@/lib/identity/adminContext'

// Vytal — Phase 6.6 Part 14/15/23. The founder's admin product-context
// switcher. Only lists a product if this identity actually has admin
// access to it (server-verified, never a client-side assumption) —
// Gym access is the existing, unchanged `role='super_admin'` mechanism;
// Trainer/Individual access is the new admin_product_contexts grant.
export default async function AdminProductsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await getAdminProductAccess(supabase, user.id)
  if (!hasAnyAdminAccess(access)) redirect('/login')

  const cards = [
    { key: 'gym', label: 'Vytal for Gyms', desc: 'Full existing admin dashboard — gyms, members, plans, prompts, error logs.', href: '/admin', granted: access.gym, status: 'Full dashboard' },
    { key: 'trainer', label: 'Vytal for Personal Trainers', desc: 'Product-specific admin context.', href: '/admin/trainer', granted: access.trainer, status: 'Minimal — no dedicated Trainer admin dashboard exists yet' },
    { key: 'individual', label: 'Vytal Individual', desc: 'Product-specific admin context.', href: '/admin/individual', granted: access.individual, status: 'Minimal — no dedicated Individual admin dashboard exists yet' },
  ]

  return (
    <div className="min-h-screen px-6 py-16" style={{ background: '#000' }}>
      <div className="max-w-2xl mx-auto">
        <div className="font-syne font-black text-2xl mb-1" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Vytal Admin
        </div>
        <p className="text-white/40 text-sm mb-10">Choose which product you want to administer.</p>

        <div className="space-y-3">
          {cards.filter(c => c.granted).map(c => (
            <Link
              key={c.key}
              href={c.href}
              className="block rounded-2xl p-5 transition-colors"
              style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}
            >
              <div className="text-white font-semibold">{c.label}</div>
              <div className="text-white/40 text-xs mt-1">{c.desc}</div>
              <div className="text-white/25 text-[11px] mt-2 uppercase tracking-widest">{c.status}</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
