'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect, trackSettingsUpdated } from '@/lib/analytics/client'
import MyDataSection from '@/components/member/MyDataSection'
import { resolveBrandTokens } from '@/lib/design/theme'

// Vytal V2 Milestone 3A — the gym MEMBER settings experience (fitness-
// oriented only, per spec): Goals, Body stats, Experience, Preferences,
// Equipment, Medical/Allergies, Notifications, Privacy. Renamed from the
// old role-agnostic ProfileClient.tsx, which this replaces — same fields,
// same save logic (no backend change), reorganized into the sections the
// brief names instead of one flat form.
const tokens = resolveBrandTokens('gym')

const GOALS = [
  { id: 'fat_loss', label: 'Fat Loss' },
  { id: 'muscle_gain', label: 'Muscle Gain' },
  { id: 'strength', label: 'Strength' },
  { id: 'fitness', label: 'Fitness' },
]
const EXPERIENCES = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
]
const GENDERS = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
]
const DIETS = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'eggetarian', label: 'Eggetarian' },
  { id: 'non_vegetarian', label: 'Non-vegetarian' },
  { id: 'vegan', label: 'Vegan' },
]
const EQUIPMENT = [
  'Bodyweight only', 'Dumbbells', 'Barbell & plates', 'Kettlebells', 'Resistance bands',
  'Pull-up bar', 'Bench', 'Cable machine', 'Treadmill', 'Stationary bike', 'Rowing machine',
  'Full commercial gym',
]
const ALLERGENS = [
  'Milk', 'Eggs', 'Peanuts', 'Tree nuts', 'Soy', 'Wheat / Gluten', 'Fish', 'Shellfish',
  'Sesame', 'Mustard', 'Celery', 'Lupin', 'Molluscs', 'Sulphites',
]

const TIER_LABELS: Record<string, string> = {
  free: 'Free preview',
  individual_solo: 'Solo',
  individual_pro: 'Pro',
  individual_elite: 'Elite',
}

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

function ComingSoonRow({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between py-2.5" style={{ borderTop: `1px solid ${tokens.border}` }}>
      <span className="text-sm" style={{ color: tokens.textSecondary }}>{label}</span>
      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: tokens.surfaceSubtle, color: tokens.textMuted }}>Coming soon</span>
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-1.5 rounded-lg text-sm transition-colors"
      style={
        active
          ? { background: `${tokens.accent}26`, border: `1px solid ${tokens.accent}99`, color: tokens.textPrimary }
          : { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }
      }
    >
      {children}
    </button>
  )
}

interface LatestWeight {
  weight_kg: number | null
  created_at: string
}

export default function MemberSettingsClient({ profile, userId, hasPlan = false, latestWeight = null }: { profile: any; userId: string; hasPlan?: boolean; latestWeight?: LatestWeight | null }) {
  const supabase = createClient()

  const [name, setName] = useState(profile.name || '')
  const [age, setAge] = useState(profile.age != null ? String(profile.age) : '')
  const [gender, setGender] = useState(profile.gender || '')
  const [goal, setGoal] = useState(profile.primary_goal || '')
  const [experience, setExperience] = useState(profile.training_experience || '')
  const [days, setDays] = useState(profile.days_available != null ? String(profile.days_available) : '')
  const [diet, setDiet] = useState(profile.dietary_preference || '')
  const [dietBudget, setDietBudget] = useState<number>(
    typeof profile.diet_budget === 'number' ? profile.diet_budget : 3000,
  )
  const [supplementsOk, setSupplementsOk] = useState<boolean>(profile.supplements_ok === true)
  const [equipment, setEquipment] = useState<string[]>(
    Array.isArray(profile.available_equipment) ? profile.available_equipment : [],
  )
  const [allergens, setAllergens] = useState<string[]>(
    Array.isArray(profile.allergens) ? profile.allergens : [],
  )
  const [otherAllergens, setOtherAllergens] = useState(profile.other_allergens || '')
  const [injuries, setInjuries] = useState(profile.injury_history || '')
  const [medical, setMedical] = useState(profile.medical_considerations || '')
  const [saving, setSaving] = useState(false)

  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [changingPass, setChangingPass] = useState(false)

  const [showRegen, setShowRegen] = useState(false)
  const [regenerating, setRegenerating] = useState(false)

  const toggle = (list: string[], set: (v: string[]) => void, item: string) =>
    set(list.includes(item) ? list.filter(i => i !== item) : [...list, item])

  const tier = profile.plan_tier || 'free'
  const tierLabel = TIER_LABELS[tier] || tier

  async function handleSave() {
    if (!name.trim()) { toast.error('Name is required'); return }
    if (age && (isNaN(parseInt(age)) || parseInt(age) < 18 || parseInt(age) > 120)) {
      toast.error('Please enter a valid age (18+)'); return
    }
    setSaving(true)
    const core: Record<string, unknown> = {
      name: name.trim(),
      age: age ? parseInt(age) : null,
      gender: gender || null,
      primary_goal: goal || null,
      training_experience: experience || null,
      days_available: days ? parseInt(days) : null,
      dietary_preference: diet || null,
      available_equipment: equipment.length ? equipment : null,
      allergens: allergens.length ? allergens : null,
      other_allergens: otherAllergens.trim() || null,
      injury_history: injuries.trim() || null,
      medical_considerations: medical.trim() || null,
    }
    try {
      const { error } = await supabase.from('profiles')
        .update({ ...core, diet_budget: dietBudget, supplements_ok: supplementsOk })
        .eq('user_id', userId)
      if (error) {
        const { error: retryErr } = await supabase.from('profiles').update(core).eq('user_id', userId)
        if (retryErr) throw retryErr
      }
      toast.success('Settings saved')
      trackSettingsUpdated({ role: 'member' })
      if (hasPlan) setShowRegen(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save settings')
    } finally {
      setSaving(false)
    }
  }

  async function handleRegenerate() {
    setRegenerating(true)
    try {
      const res = await fetch('/api/generate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: userId, source: 'profile_update' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not update your plan')
      toast.success('Your plan has been updated')
      window.location.href = '/member-dashboard'
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update your plan')
      setRegenerating(false)
    }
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
    } finally {
      setChangingPass(false)
    }
  }

  async function handleSignOut() {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  if (regenerating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-6" style={{ background: tokens.background }}>
        <div
          className="w-16 h-16 rounded-full mb-6"
          style={{ border: `3px solid ${tokens.accent}33`, borderTopColor: tokens.accent, animation: 'spin 1s linear infinite' }}
        />
        <h2 className="font-syne font-bold text-xl mb-2" style={{ color: tokens.textPrimary }}>Updating your plan…</h2>
        <p className="text-sm max-w-sm" style={{ color: tokens.textMuted }}>
          Re-adapting your workout, nutrition and assessment to your new preferences. This takes a few seconds.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: tokens.background }}>
      <header
        className="sticky top-0 z-40 px-4 md:px-6 py-4"
        style={{ borderBottom: `1px solid ${tokens.border}`, background: tokens.background }}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <a href="/member-dashboard" className="text-sm transition-colors" style={{ color: tokens.textSecondary }}>← Back</a>
          <div className="font-syne font-bold text-sm tracking-wide" style={{ color: tokens.textPrimary }}>Settings</div>
          <button onClick={handleSignOut} className="px-3 py-1.5 rounded-xl text-sm transition-colors" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-6 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>Settings</h1>
          <p className="mb-8" style={{ color: tokens.textMuted }}>Update your details so your plans stay personalised to you.</p>

          <Section title="Account">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} style={labelStyle}>Email</label>
                <div className="rounded-xl px-4 py-3 text-sm" style={{ ...fieldStyle, color: tokens.textSecondary }}>{profile.email}</div>
              </div>
              <div>
                <label className={labelCls} style={labelStyle}>Membership</label>
                <div className="flex items-center gap-3">
                  <div className="rounded-xl px-4 py-3 text-sm flex-1" style={fieldStyle}>{tierLabel}</div>
                  <a href="/upgrade" className="shrink-0 px-4 py-3 rounded-xl text-sm font-semibold text-black" style={{ background: '#F5F5F7' }}>Manage</a>
                </div>
              </div>
            </div>
          </Section>

          <Section title="Goals & experience" desc="These drive how Vytal personalises your workout and nutrition.">
            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className={labelCls} style={labelStyle}>Name</label>
                <input value={name} onChange={e => setName(e.target.value)} className={fieldCls} style={fieldStyle} placeholder="Your name" />
              </div>
              <div>
                <label className={labelCls} style={labelStyle}>Age</label>
                <input value={age} onChange={e => setAge(e.target.value)} type="number" min={18} max={120} className={fieldCls} style={fieldStyle} placeholder="18+" />
              </div>
            </div>
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Gender</label>
              <div className="flex flex-wrap gap-2">
                {GENDERS.map(g => <Chip key={g.id} active={gender === g.id} onClick={() => setGender(g.id)}>{g.label}</Chip>)}
              </div>
            </div>
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Primary goal</label>
              <div className="flex flex-wrap gap-2">
                {GOALS.map(g => <Chip key={g.id} active={goal === g.id} onClick={() => setGoal(g.id)}>{g.label}</Chip>)}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} style={labelStyle}>Training experience</label>
                <div className="flex flex-wrap gap-2">
                  {EXPERIENCES.map(x => <Chip key={x.id} active={experience === x.id} onClick={() => setExperience(x.id)}>{x.label}</Chip>)}
                </div>
              </div>
              <div>
                <label className={labelCls} style={labelStyle}>Days available / week</label>
                <input value={days} onChange={e => setDays(e.target.value)} type="number" min={1} max={7} className={fieldCls} style={fieldStyle} placeholder="1–7" />
              </div>
            </div>
          </Section>

          <Section title="Body stats" desc={latestWeight ? `Sourced from your latest BCA scan (${new Date(latestWeight.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}).` : 'Upload a Body Composition Analysis (BCA) scan to track this.'}>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} style={labelStyle}>Weight</label>
                <div className="rounded-xl px-4 py-3 text-sm font-mono" style={{ ...fieldStyle, color: tokens.textSecondary }}>
                  {latestWeight?.weight_kg != null ? `${latestWeight.weight_kg} kg` : '— no scan yet'}
                </div>
              </div>
            </div>
          </Section>

          <Section title="Preferences" desc="Used to build meals that fit your diet and budget.">
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Dietary preference</label>
              <div className="flex flex-wrap gap-2">
                {DIETS.map(d => <Chip key={d.id} active={diet === d.id} onClick={() => setDiet(d.id)}>{d.label}</Chip>)}
              </div>
            </div>
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Monthly diet budget — ₹{dietBudget.toLocaleString('en-IN')}</label>
              <input type="range" min={3000} max={6000} step={250} value={dietBudget} onChange={e => setDietBudget(parseInt(e.target.value))} className="w-full" style={{ accentColor: tokens.accent }} />
              <div className="flex justify-between text-xs mt-1" style={{ color: tokens.textMuted }}><span>₹3,000</span><span>₹6,000</span></div>
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Open to whey protein &amp; creatine?</label>
              <div className="flex gap-2">
                <Chip active={supplementsOk} onClick={() => setSupplementsOk(true)}>Yes</Chip>
                <Chip active={!supplementsOk} onClick={() => setSupplementsOk(false)}>No</Chip>
              </div>
            </div>
          </Section>

          <Section title="Equipment" desc="Your workouts only use gear you actually have.">
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT.map(eq => <Chip key={eq} active={equipment.includes(eq)} onClick={() => toggle(equipment, setEquipment, eq)}>{eq}</Chip>)}
            </div>
          </Section>

          <Section title="Medical & allergies" desc="Vytal is a fitness assistant, not a medical service — this helps it avoid unsafe suggestions.">
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Allergens to avoid</label>
              <div className="flex flex-wrap gap-2">
                {ALLERGENS.map(a => <Chip key={a} active={allergens.includes(a)} onClick={() => toggle(allergens, setAllergens, a)}>{a}</Chip>)}
              </div>
            </div>
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Other allergens (optional)</label>
              <input value={otherAllergens} onChange={e => setOtherAllergens(e.target.value)} className={fieldCls} style={fieldStyle} placeholder="e.g. kiwi, gelatin" />
            </div>
            <div className="mb-4">
              <label className={labelCls} style={labelStyle}>Injury history</label>
              <textarea value={injuries} onChange={e => setInjuries(e.target.value)} rows={2} className={fieldCls} style={fieldStyle} placeholder="Any past or current injuries" />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Medical considerations</label>
              <textarea value={medical} onChange={e => setMedical(e.target.value)} rows={2} className={fieldCls} style={fieldStyle} placeholder="Conditions or medication we should be aware of" />
            </div>
          </Section>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full rounded-xl py-3.5 font-semibold text-black text-sm mb-10 transition-opacity disabled:opacity-60"
            style={{ background: '#F5F5F7' }}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>

          {showRegen && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-5 mb-10 -mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{ background: `${tokens.accent}14`, border: `1px solid ${tokens.accent}59` }}
            >
              <div>
                <div className="font-semibold" style={{ color: tokens.textPrimary }}>Preferences saved — adapt your plan?</div>
                <div className="text-sm" style={{ color: tokens.textSecondary }}>Re-generate your workout &amp; nutrition to match. Reuses your latest report — no scan credit used.</div>
              </div>
              <button onClick={handleRegenerate} className="shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold text-black" style={{ background: '#F5F5F7' }}>
                Update my plan →
              </button>
            </motion.div>
          )}

          <Section title="Notifications">
            <ComingSoonRow label="Check-in reminders" />
            <ComingSoonRow label="Plan update alerts" />
            <ComingSoonRow label="Streak & badge notifications" />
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
            <button
              onClick={handleChangePassword}
              disabled={changingPass}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-60"
              style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
            >
              {changingPass ? 'Updating…' : 'Update password'}
            </button>
          </Section>

          <h2 className="font-syne font-bold text-lg mb-4" style={{ color: tokens.textPrimary }}>Privacy</h2>
          <MyDataSection />

          <div className="text-center pb-16">
            <button onClick={handleSignOut} className="text-sm transition-colors" style={{ color: tokens.textMuted }}>
              Sign out of Vytal
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
