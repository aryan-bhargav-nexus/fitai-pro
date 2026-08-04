'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { resolveBrandTokens } from '@/lib/design/theme'
import ListCard from '@/components/ui/ListCard'

// Vytal V2 Milestone 3A — the Trainer settings experience, distinct from
// both the Member and Gym Owner settings pages. Qualifications/
// Specialisations/Working Hours have no backing columns yet, so they're
// shown as clearly-labeled "Coming soon" sections rather than fields that
// silently don't save — Trainer Profile, Assigned Members, and Security
// are fully wired to real data/APIs.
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
        <div key={item} className="flex items-center justify-between py-2.5 first:pt-0" style={{ borderTop: '1px solid transparent' }}>
          <span className="text-sm" style={{ color: tokens.textSecondary }}>{item}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: tokens.surfaceSubtle, color: tokens.textMuted }}>Coming soon</span>
        </div>
      ))}
    </Section>
  )
}

interface AssignedMember {
  id: string
  name: string
  email: string
  primary_goal: string | null
  isGeneral: boolean
}

interface TrainerSettingsClientProps {
  profile: any
  gymName: string
  assignedMembers: AssignedMember[]
}

export default function TrainerSettingsClient({ profile, gymName, assignedMembers }: TrainerSettingsClientProps) {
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
    window.location.href = '/auth/signout'
  }

  return (
    <div className="min-h-screen" style={{ background: tokens.background }}>
      <header className="sticky top-0 z-40 px-4 md:px-6 py-4" style={{ borderBottom: `1px solid ${tokens.border}`, background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <a href="/gym-dashboard" className="text-sm transition-colors" style={{ color: tokens.textSecondary }}>← Back</a>
          <div className="font-syne font-bold text-sm tracking-wide" style={{ color: tokens.textPrimary }}>Settings</div>
          <button onClick={handleSignOut} className="px-3 py-1.5 rounded-xl text-sm transition-colors" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>Sign out</button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-6 py-8">
        <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>Trainer Settings</h1>
        <p className="mb-8" style={{ color: tokens.textMuted }}>{gymName}</p>

        <Section title="Trainer profile">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} style={labelStyle}>Name</label>
              <input value={name} onChange={e => setName(e.target.value)} className={fieldCls} style={fieldStyle} placeholder="Your name" />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Email</label>
              <div className="rounded-xl px-4 py-3 text-sm" style={{ ...fieldStyle, color: tokens.textSecondary }}>{profile.email}</div>
            </div>
          </div>
          <button onClick={handleSave} disabled={saving} className="mt-4 px-5 py-2.5 rounded-xl text-sm font-bold text-black disabled:opacity-60" style={{ background: tokens.accentGradient }}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </Section>

        <ComingSoonSection title="Qualifications" items={['Certifications & credentials']} />
        <ComingSoonSection title="Specialisations" items={['Training specialities']} />
        <ComingSoonSection title="Working hours" items={['Weekly availability']} />

        <div className="mb-6">
          <ListCard
            context="gym"
            title={`Assigned members (${assignedMembers.length})`}
            emptyLabel="No members assigned to you yet."
            rows={assignedMembers.slice(0, 8).map(m => ({
              id: m.id,
              primary: m.name,
              secondary: m.email,
              trailing: (
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: m.isGeneral ? tokens.surfaceSubtle : `${tokens.accent}1A`, color: m.isGeneral ? tokens.textMuted : tokens.accent }}>
                  {m.isGeneral ? 'General' : 'Assigned'}
                </span>
              ),
            }))}
            footerLabel={assignedMembers.length > 8 ? 'View all in Members →' : undefined}
            onFooterClick={() => { window.location.href = '/gym-dashboard?tab=members' }}
          />
        </div>

        <ComingSoonSection title="Notifications" items={['Check-in reminders', 'Plan review alerts']} />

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
