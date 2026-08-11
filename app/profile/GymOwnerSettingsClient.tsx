'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect, trackSettingsUpdated } from '@/lib/analytics/client'
import { resolveBrandTokens } from '@/lib/design/theme'
import ListCard from '@/components/ui/ListCard'
import StatCard from '@/components/ui/StatCard'

// Vytal V2 Milestone 3A — the Gym Owner settings experience: business-
// oriented sections, distinct from Member/Trainer/Admin settings. Team
// (real trainer roster) and Account/Security (real) are fully wired.
// Gym Information is read-only (no update-gym API exists yet — showing an
// editable field that silently doesn't persist would be worse than an
// honest read-only display). Branding/Membership Plans/Billing/
// Notifications/Integrations/AI Behaviour have no backing data yet and are
// shown as clearly-labeled "Coming soon" sections rather than fabricated
// interactive controls.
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

function ComingSoonSection({ title, items }: { title: string; items: string[] }) {
  return (
    <Section title={title}>
      {items.map(item => (
        <div key={item} className="flex items-center justify-between py-2.5">
          <span className="text-sm" style={{ color: tokens.textSecondary }}>{item}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: tokens.surfaceSubtle, color: tokens.textMuted }}>Coming soon</span>
        </div>
      ))}
    </Section>
  )
}

interface Trainer { id: string; name: string; email: string; created_at: string }

interface GymOwnerSettingsClientProps {
  profile: any
  gymName: string
  gymType: string
  trainers: Trainer[]
  memberCount: number
}

export default function GymOwnerSettingsClient({ profile, gymName, gymType, trainers, memberCount }: GymOwnerSettingsClientProps) {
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
      trackSettingsUpdated({ role: 'gym_owner' })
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
          <a href="/gym-dashboard" className="text-sm transition-colors" style={{ color: tokens.textSecondary }}>← Back</a>
          <div className="font-syne font-bold text-sm tracking-wide" style={{ color: tokens.textPrimary }}>Settings</div>
          <button onClick={handleSignOut} className="px-3 py-1.5 rounded-xl text-sm transition-colors" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>Sign out</button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-6 py-8">
        <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>Gym Settings</h1>
        <p className="mb-8" style={{ color: tokens.textMuted }}>{gymName}</p>

        <Section title="Gym information">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} style={labelStyle}>Gym name</label>
              <div className="rounded-xl px-4 py-3 text-sm" style={{ ...fieldStyle, color: tokens.textSecondary }}>{gymName}</div>
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Type</label>
              <div className="rounded-xl px-4 py-3 text-sm capitalize" style={{ ...fieldStyle, color: tokens.textSecondary }}>{gymType}</div>
            </div>
          </div>
        </Section>

        <ComingSoonSection title="Branding" items={['Logo', 'Brand colour']} />

        <div className="grid grid-cols-2 gap-3 mb-6">
          <StatCard context="gym" label="Trainers" value={trainers.length} />
          <StatCard context="gym" label="Members" value={memberCount} />
        </div>

        <div className="mb-6">
          <ListCard
            context="gym"
            title="Team"
            emptyLabel="No trainers yet."
            rows={trainers.map(t => ({ id: t.id, primary: t.name, secondary: t.email }))}
            footerLabel="Manage team in Members →"
            onFooterClick={() => { window.location.href = '/gym-dashboard?tab=members' }}
          />
        </div>

        <Section title="Roles & permissions" desc="Trainers see members explicitly assigned to them, plus unassigned (general) members. You see everyone. Reassign members from the Members table.">
          <button onClick={() => { window.location.href = '/gym-dashboard?tab=members' }} className="px-4 py-2.5 rounded-xl text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>
            Go to Members →
          </button>
        </Section>

        <ComingSoonSection title="Membership plans" items={['Plan tiers & pricing']} />
        <ComingSoonSection title="Billing" items={['Payment method', 'Invoices']} />
        <ComingSoonSection title="Notifications" items={['Attention alerts', 'Weekly summary email']} />
        <ComingSoonSection title="Integrations" items={['Access control / biometric check-in']} />
        <ComingSoonSection title="AI behaviour" items={['Plan generation tone & constraints']} />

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
