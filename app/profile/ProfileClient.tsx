'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import MyDataSection from '@/components/member/MyDataSection'

// Value sets must match the DB check constraints / onboarding.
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

const labelCls = 'block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2'
const fieldCls =
  'w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-[#3B82F6]'
const fieldStyle = { background: '#0d0d0d', border: '1px solid #1e1e1e' } as const

function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-6 mb-6" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <h2 className="font-syne font-bold text-lg text-white mb-1">{title}</h2>
      {desc && <p className="text-white/40 text-sm mb-5">{desc}</p>}
      {!desc && <div className="mb-5" />}
      {children}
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
          ? { background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.6)', color: '#fff' }
          : { background: '#0d0d0d', border: '1px solid #1e1e1e', color: 'rgba(255,255,255,0.55)' }
      }
    >
      {children}
    </button>
  )
}

export default function ProfileClient({ profile, userId, hasPlan = false }: { profile: any; userId: string; hasPlan?: boolean }) {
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

  const tier = profile.plan_tier || (profile.role === 'super_admin' ? 'admin' : 'free')
  const tierLabel = profile.role === 'super_admin' ? 'Super Admin' : (TIER_LABELS[tier] || tier)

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
        // Newer columns may not exist yet — retry with the core fields only.
        const { error: retryErr } = await supabase.from('profiles').update(core).eq('user_id', userId)
        if (retryErr) throw retryErr
      }
      toast.success('Profile saved')
      // Offer to re-adapt the plan to the new preferences (only if one exists).
      if (hasPlan) setShowRegen(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save profile')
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
    window.location.href = '/auth/signout'
  }

  const backHref = profile.role === 'super_admin' ? '/admin' : '/member-dashboard'

  if (regenerating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-6" style={{ background: '#000' }}>
        <div
          className="w-16 h-16 rounded-full mb-6"
          style={{ border: '3px solid rgba(59,130,246,0.2)', borderTopColor: '#3B82F6', animation: 'spin 1s linear infinite' }}
        />
        <h2 className="font-syne font-bold text-xl text-white mb-2">Updating your plan…</h2>
        <p className="text-white/40 text-sm max-w-sm">
          Re-adapting your workout, nutrition and assessment to your new preferences. This takes a few seconds.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <header
        className="sticky top-0 z-40 px-4 md:px-6 py-4"
        style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <a href={backHref} className="text-white/60 hover:text-white text-sm transition-colors">← Back</a>
          <div
            className="font-syne font-black text-2xl"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Vytal
          </div>
          <button
            onClick={handleSignOut}
            className="px-3 py-1.5 rounded-xl text-sm text-white/40 hover:text-white transition-colors"
            style={{ border: '1px solid #1a1a1a' }}
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-6 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <h1 className="font-syne font-black text-3xl text-white mb-1">Profile &amp; Settings</h1>
          <p className="text-white/40 mb-8">Update your details so your plans stay personalised to you.</p>

          {/* ACCOUNT */}
          <Card title="Account">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Email</label>
                <div className="rounded-xl px-4 py-3 text-sm text-white/50" style={fieldStyle}>{profile.email}</div>
              </div>
              <div>
                <label className={labelCls}>Membership</label>
                <div className="flex items-center gap-3">
                  <div className="rounded-xl px-4 py-3 text-sm text-white flex-1" style={fieldStyle}>{tierLabel}</div>
                  {profile.role !== 'super_admin' && (
                    <a href="/upgrade" className="shrink-0 px-4 py-3 rounded-xl text-sm font-semibold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
                      Manage
                    </a>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* DETAILS */}
          <Card title="Your details" desc="These drive how Vytal personalises your workout and nutrition.">
            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className={labelCls}>Name</label>
                <input value={name} onChange={e => setName(e.target.value)} className={fieldCls} style={fieldStyle} placeholder="Your name" />
              </div>
              <div>
                <label className={labelCls}>Age</label>
                <input value={age} onChange={e => setAge(e.target.value)} type="number" min={18} max={120} className={fieldCls} style={fieldStyle} placeholder="18+" />
              </div>
            </div>

            <div className="mb-4">
              <label className={labelCls}>Gender</label>
              <div className="flex flex-wrap gap-2">
                {GENDERS.map(g => <Chip key={g.id} active={gender === g.id} onClick={() => setGender(g.id)}>{g.label}</Chip>)}
              </div>
            </div>

            <div className="mb-4">
              <label className={labelCls}>Primary goal</label>
              <div className="flex flex-wrap gap-2">
                {GOALS.map(g => <Chip key={g.id} active={goal === g.id} onClick={() => setGoal(g.id)}>{g.label}</Chip>)}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className={labelCls}>Training experience</label>
                <div className="flex flex-wrap gap-2">
                  {EXPERIENCES.map(x => <Chip key={x.id} active={experience === x.id} onClick={() => setExperience(x.id)}>{x.label}</Chip>)}
                </div>
              </div>
              <div>
                <label className={labelCls}>Days available / week</label>
                <input value={days} onChange={e => setDays(e.target.value)} type="number" min={1} max={7} className={fieldCls} style={fieldStyle} placeholder="1–7" />
              </div>
            </div>
          </Card>

          {/* NUTRITION PREFS */}
          <Card title="Nutrition preferences" desc="Used to build meals that fit your diet and budget.">
            <div className="mb-4">
              <label className={labelCls}>Dietary preference</label>
              <div className="flex flex-wrap gap-2">
                {DIETS.map(d => <Chip key={d.id} active={diet === d.id} onClick={() => setDiet(d.id)}>{d.label}</Chip>)}
              </div>
            </div>

            <div className="mb-4">
              <label className={labelCls}>Monthly diet budget — ₹{dietBudget.toLocaleString('en-IN')}</label>
              <input
                type="range" min={3000} max={6000} step={250}
                value={dietBudget} onChange={e => setDietBudget(parseInt(e.target.value))}
                className="w-full accent-[#3B82F6]"
              />
              <div className="flex justify-between text-white/30 text-xs mt-1"><span>₹3,000</span><span>₹6,000</span></div>
            </div>

            <div className="mb-4">
              <label className={labelCls}>Open to whey protein &amp; creatine?</label>
              <div className="flex gap-2">
                <Chip active={supplementsOk} onClick={() => setSupplementsOk(true)}>Yes</Chip>
                <Chip active={!supplementsOk} onClick={() => setSupplementsOk(false)}>No</Chip>
              </div>
            </div>

            <div className="mb-4">
              <label className={labelCls}>Allergens to avoid</label>
              <div className="flex flex-wrap gap-2">
                {ALLERGENS.map(a => <Chip key={a} active={allergens.includes(a)} onClick={() => toggle(allergens, setAllergens, a)}>{a}</Chip>)}
              </div>
            </div>

            <div>
              <label className={labelCls}>Other allergens (optional)</label>
              <input value={otherAllergens} onChange={e => setOtherAllergens(e.target.value)} className={fieldCls} style={fieldStyle} placeholder="e.g. kiwi, gelatin" />
            </div>
          </Card>

          {/* EQUIPMENT */}
          <Card title="Available equipment" desc="Your workouts only use gear you actually have.">
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT.map(eq => <Chip key={eq} active={equipment.includes(eq)} onClick={() => toggle(equipment, setEquipment, eq)}>{eq}</Chip>)}
            </div>
          </Card>

          {/* HEALTH */}
          <Card title="Health & safety" desc="Vytal is a fitness assistant, not a medical service — this helps it avoid unsafe suggestions.">
            <div className="mb-4">
              <label className={labelCls}>Injury history</label>
              <textarea value={injuries} onChange={e => setInjuries(e.target.value)} rows={2} className={fieldCls} style={fieldStyle} placeholder="Any past or current injuries" />
            </div>
            <div>
              <label className={labelCls}>Medical considerations</label>
              <textarea value={medical} onChange={e => setMedical(e.target.value)} rows={2} className={fieldCls} style={fieldStyle} placeholder="Conditions or medication we should be aware of" />
            </div>
          </Card>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full rounded-xl py-3.5 font-semibold text-black text-sm mb-10 transition-opacity disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.3)' }}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>

          {showRegen && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-5 mb-10 -mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.35)' }}
            >
              <div>
                <div className="text-white font-semibold">Preferences saved — adapt your plan?</div>
                <div className="text-white/50 text-sm">
                  Re-generate your workout &amp; nutrition to match. Reuses your latest report — no scan credit used.
                </div>
              </div>
              <button
                onClick={handleRegenerate}
                className="shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold text-black"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
              >
                Update my plan →
              </button>
            </motion.div>
          )}

          {/* PASSWORD */}
          <Card title="Change password">
            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className={labelCls}>New password</label>
                <input value={newPass} onChange={e => setNewPass(e.target.value)} type="password" className={fieldCls} style={fieldStyle} placeholder="At least 8 characters" />
              </div>
              <div>
                <label className={labelCls}>Confirm password</label>
                <input value={confirmPass} onChange={e => setConfirmPass(e.target.value)} type="password" className={fieldCls} style={fieldStyle} placeholder="Re-enter password" />
              </div>
            </div>
            <button
              onClick={handleChangePassword}
              disabled={changingPass}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity disabled:opacity-60"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
            >
              {changingPass ? 'Updating…' : 'Update password'}
            </button>
          </Card>

          <MyDataSection />

          <div className="text-center pb-16">
            <button onClick={handleSignOut} className="text-white/40 hover:text-white text-sm transition-colors">
              Sign out of Vytal
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
