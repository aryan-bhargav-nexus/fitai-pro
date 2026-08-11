'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect, trackSettingsUpdated } from '@/lib/analytics/client'
import { resolveBrandTokens } from '@/lib/design/theme'
import StatCard from '@/components/ui/StatCard'
import ListCard from '@/components/ui/ListCard'

// Vytal V2 Milestone 3A — Admin (super_admin) settings: platform-wide,
// never gym-specific. Links out to the existing admin sub-surfaces
// (Products, Trainer admin, Individual admin, and the main console's
// gyms/plans/prompts tabs) rather than duplicating them here.
const tokens = resolveBrandTokens('gym')

const labelCls = 'block text-xs font-semibold uppercase tracking-wider mb-2'
const fieldCls = 'w-full rounded-xl px-4 py-3 text-sm outline-none'
const fieldStyle = { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary } as const
const labelStyle = { color: tokens.textMuted }

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-6 mb-6" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <h2 className="font-syne font-bold text-lg mb-1" style={{ color: tokens.textPrimary }}>{title}</h2>
      {desc && <p className="text-sm mb-5" style={{ color: tokens.textMuted }}>{desc}</p>}
      {!desc && <div className="mb-5" />}
      {children}
    </div>
  )
}

interface AdminSettingsClientProps {
  profile: { id: string; name: string; email: string }
  gymCount: number
  profileCount: number
}

export default function AdminSettingsClient({ profile, gymCount, profileCount }: AdminSettingsClientProps) {
  const supabase = createClient()
  const [name, setName] = useState(profile.name || '')
  const [saving, setSaving] = useState(false)
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [changingPass, setChangingPass] = useState(false)

  async function handleSave() {
    if (!name.trim()) { toast.error('Name is required'); return }
    setSaving(true)
    try {
      const { error } = await supabase.from('profiles').update({ name: name.trim() }).eq('id', profile.id)
      if (error) throw error
      toast.success('Settings saved')
      trackSettingsUpdated({ role: 'super_admin' })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save settings')
    } finally { setSaving(false) }
  }

  async function handleChangePassword() {
    if (newPass.length < 8) { toast.error('Password must be at least 8 characters'); return }
    if (newPass !== confirmPass) { toast.error('Passwords do not match'); return }
    setChangingPass(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPass })
      if (error) throw error
      toast.success('Password updated')
      setNewPass(''); setConfirmPass('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update password')
    } finally { setChangingPass(false) }
  }

  async function handleSignOut() {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  return (
    <div className="min-h-screen" style={{ background: tokens.background }}>
      <header className="sticky top-0 z-40 px-4 md:px-6 py-4" style={{ borderBottom: `1px solid ${tokens.border}`, background: tokens.background }}>
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <a href="/admin" className="text-sm transition-colors" style={{ color: tokens.textSecondary }}>← Back</a>
          <div className="font-syne font-bold text-sm tracking-wide" style={{ color: tokens.textPrimary }}>Platform Settings</div>
          <button onClick={handleSignOut} className="px-3 py-1.5 rounded-xl text-sm transition-colors" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>Sign out</button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-6 py-8">
        <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>Admin Settings</h1>
        <p className="mb-8" style={{ color: tokens.textMuted }}>Platform-wide configuration — not a gym's settings.</p>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <StatCard context="gym" label="Gyms on platform" value={gymCount} />
          <StatCard context="gym" label="Total profiles" value={profileCount} />
        </div>

        <div className="mb-6">
          <ListCard
            context="gym"
            title="Platform areas"
            rows={[
              { id: 'console', primary: 'Admin console', secondary: 'Gyms, plans, AI prompts, waitlist' },
              { id: 'products', primary: 'Products', secondary: 'Gym / Trainer / Individual product access' },
              { id: 'trainer', primary: 'Trainer admin', secondary: 'Trainer-context overview' },
              { id: 'individual', primary: 'Individual admin', secondary: 'Individual subscriber overview' },
            ]}
            footerLabel={undefined}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 mb-6">
          <a href="/admin" className="rounded-xl px-4 py-3 text-center text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>Console →</a>
          <a href="/admin/products" className="rounded-xl px-4 py-3 text-center text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>Products →</a>
          <a href="/admin/trainer" className="rounded-xl px-4 py-3 text-center text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>Trainer admin →</a>
          <a href="/admin/individual" className="rounded-xl px-4 py-3 text-center text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>Individual admin →</a>
        </div>

        <Section title="Account">
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className={labelCls} style={labelStyle}>Name</label>
              <input value={name} onChange={e => setName(e.target.value)} className={fieldCls} style={fieldStyle} placeholder="Your name" />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Email</label>
              <div className="rounded-xl px-4 py-3 text-sm" style={{ ...fieldStyle, color: tokens.textSecondary }}>{profile.email}</div>
            </div>
          </div>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60" style={{ background: '#F5F5F7', color: '#0E0E10' }}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </Section>

        <Section title="Security">
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className={labelCls} style={labelStyle}>New password</label>
              <input value={newPass} onChange={e => setNewPass(e.target.value)} type="password" className={fieldCls} style={fieldStyle} placeholder="At least 8 characters" />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Confirm password</label>
              <input value={confirmPass} onChange={e => setConfirmPass(e.target.value)} type="password" className={fieldCls} style={fieldStyle} placeholder="Re-enter password" />
            </div>
          </div>
          <button onClick={handleChangePassword} disabled={changingPass} className="px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>
            {changingPass ? 'Updating…' : 'Update password'}
          </button>
        </Section>

        <div className="text-center pb-16">
          <button onClick={handleSignOut} className="text-sm transition-colors" style={{ color: tokens.textMuted }}>Sign out of Vytal</button>
        </div>
      </main>
    </div>
  )
}
