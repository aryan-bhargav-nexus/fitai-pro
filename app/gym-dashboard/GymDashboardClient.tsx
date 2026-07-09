'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import AssessmentTab from '@/components/member/AssessmentTab'
import WorkoutTab from '@/components/member/WorkoutTab'
import NutritionTab from '@/components/member/NutritionTab'
import type { Profile } from '@/types'
import { getLabels } from '@/lib/audience-labels'

interface MemberRow {
  id: string
  user_id: string
  name: string
  email: string
  primary_goal: string | null
  training_experience: string | null
  created_at: string
  onboarding_complete: boolean
  inbody_reports: Array<{ inbody_score: number | null; body_fat_percentage: number | null; smm_kg: number | null }>
  plans: Array<{ generated_at: string }>
}

interface Props {
  ownerProfile: Profile
  gymName: string
  audience?: string
  initialMembers: MemberRow[]
}

const goalLabels: Record<string, string> = {
  fat_loss: '🔥 Fat Loss',
  muscle_gain: '💪 Muscle Gain',
  strength: '🏋️ Strength',
  fitness: '⚡ Fitness',
}

const expLabels: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export default function GymDashboardClient({ ownerProfile, gymName, audience = 'gym', initialMembers }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const L = getLabels(audience)
  const [members, setMembers] = useState(initialMembers)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [creating, setCreating] = useState(false)
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null)
  const [selectedMember, setSelectedMember] = useState<MemberRow | null>(null)
  const [memberPlans, setMemberPlans] = useState<{ assessment: string; workout: string; nutrition: string } | null>(null)
  const [loadingPlans, setLoadingPlans] = useState(false)
  const [planTab, setPlanTab] = useState<'assessment' | 'workout' | 'nutrition'>('assessment')

  const filtered = members.filter(m =>
    m.name?.toLowerCase().includes(search.toLowerCase()) ||
    m.email?.toLowerCase().includes(search.toLowerCase())
  )

  const stats = {
    total: members.length,
    plansGenerated: members.filter(m => m.plans?.length > 0).length,
    thisMonth: members.filter(m => {
      const date = new Date(m.created_at)
      const now = new Date()
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    }).length,
    avgScore: Math.round(
      (members
        .map(m => m.inbody_reports?.[0]?.inbody_score)
        .filter((s): s is number => s != null) as number[])
        .reduce((a: number, b: number) => a + b, 0) /
      Math.max(members.filter(m => m.inbody_reports?.[0]?.inbody_score != null).length, 1)
    ),
  }

  const createMember = async () => {
    if (!newName.trim() || !newEmail.trim()) {
      toast.error('Please enter name and email')
      return
    }
    setCreating(true)
    try {
      const res = await fetch('/api/create-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, email: newEmail, gymId: ownerProfile.gym_id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create member')

      toast.success('Member account created')
      setCreatedCreds({ email: newEmail, password: data.tempPassword })
      setNewName('')
      setNewEmail('')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create member')
    } finally {
      setCreating(false)
    }
  }

  const deleteMember = async (member: MemberRow) => {
    setConfirmingId(null)
    setRemovingId(member.id)
    try {
      const res = await fetch('/api/delete-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: member.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to remove member')
      setMembers(prev => prev.filter(m => m.id !== member.id))
      toast.success(`${member.name} removed`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove member')
    } finally {
      setRemovingId(null)
    }
  }

  const viewMember = async (member: MemberRow) => {
    setSelectedMember(member)
    setMemberPlans(null)
    setPlanTab('assessment')
    setLoadingPlans(true)

    const { data } = await supabase
      .from('plans')
      .select('trainer_assessment, workout_plan, nutrition_plan')
      .eq('member_id', member.id)
      .order('generated_at', { ascending: false })
      .limit(1)
      .single()

    if (data) {
      setMemberPlans({
        assessment: data.trainer_assessment,
        workout: data.workout_plan,
        nutrition: data.nutrition_plan,
      })
    }
    setLoadingPlans(false)
  }

  const signOut = async () => {
    // Full navigation through the server sign-out route so the auth cookies are
    // actually cleared (a soft router.push left the session alive).
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <header
        className="sticky top-0 z-40 px-4 md:px-6 py-4"
        style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex flex-col leading-tight">
              <div
                className="font-syne font-black text-2xl"
                style={{
                  background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Vytal
              </div>
            </div>
            <span
              className="hidden md:inline-block px-2 py-0.5 rounded-full text-xs font-semibold"
              style={{ background: 'rgba(59,130,246,0.1)', color: '#3B82F6', border: '1px solid rgba(59,130,246,0.2)' }}
            >
              {L.ownerRole}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden md:block text-white/50 text-sm">{gymName}</span>
            <button
              onClick={signOut}
              className="px-3 py-1.5 rounded-xl text-sm text-white/40 hover:text-white transition-colors"
              style={{ border: '1px solid #1a1a1a' }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-6 py-8">
        <div className="mb-8">
          <h1 className="font-syne font-black text-3xl text-white mb-1">{gymName}</h1>
          <p className="text-white/40">View-only dashboard · {members.length} {L.members.toLowerCase()}</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: `Total ${L.members}`, value: stats.total, icon: '👥' },
            { label: 'Plans Generated', value: stats.plansGenerated, icon: '📋' },
            { label: 'This Month', value: stats.thisMonth, icon: '📅' },
            { label: 'Avg InBody Score', value: stats.avgScore || '—', icon: '🏆' },
          ].map((s, i) => (
            <div
              key={i}
              className="rounded-2xl p-5"
              style={{ background: '#111', border: '1px solid #1a1a1a' }}
            >
              <div className="text-xl mb-2">{s.icon}</div>
              <div className="font-mono font-black text-2xl" style={{ color: '#3B82F6' }}>{s.value}</div>
              <div className="text-white/40 text-sm mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
          <div className="p-4 md:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" style={{ borderBottom: '1px solid #1a1a1a' }}>
            <h2 className="font-syne font-bold text-white text-lg">{L.members}</h2>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div
                className="flex items-center gap-2 flex-1 sm:flex-none px-3 py-2 rounded-xl"
                style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <circle cx="6" cy="6" r="5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
                  <path d="M10 10L13 13" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  placeholder={`Search ${L.members.toLowerCase()}...`}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="bg-transparent text-white text-sm outline-none placeholder:text-white/20 w-40"
                />
              </div>
              <button
                onClick={() => { setCreatedCreds(null); setShowModal(true) }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-black whitespace-nowrap"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 16px rgba(59,130,246,0.3)' }}
              >
                + {L.addMember}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #1a1a1a' }}>
                  {['Name', 'Goal', 'Experience', 'Joined', 'InBody Score', ''].map((h, i) => (
                    <th
                      key={i}
                      className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'rgba(255,255,255,0.3)' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-white/30">
                      {search ? `No ${L.members.toLowerCase()} found` : `No ${L.members.toLowerCase()} yet. ${L.addMember} to get started!`}
                    </td>
                  </tr>
                ) : (
                  filtered.map((member, i) => {
                    const score = member.inbody_reports?.[0]?.inbody_score
                    const hasPlan = member.plans?.length > 0

                    return (
                      <tr
                        key={member.id}
                        style={{ borderBottom: i < filtered.length - 1 ? '1px solid #1a1a1a' : 'none' }}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="font-medium text-white">{member.name}</div>
                          <div className="text-white/30 text-xs mt-0.5">{member.email}</div>
                        </td>
                        <td className="px-6 py-4 text-white/60 text-sm">
                          {member.primary_goal ? goalLabels[member.primary_goal] || member.primary_goal : '—'}
                        </td>
                        <td className="px-6 py-4 text-white/60 text-sm">
                          {member.training_experience ? expLabels[member.training_experience] || member.training_experience : '—'}
                        </td>
                        <td className="px-6 py-4 text-white/40 text-sm">
                          {new Date(member.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="px-6 py-4">
                          {score ? (
                            <span
                              className="font-mono font-bold text-sm"
                              style={{ color: score >= 80 ? '#4ade80' : score >= 60 ? '#3B82F6' : '#f87171' }}
                            >
                              {score}
                            </span>
                          ) : (
                            <span className="text-white/20 text-sm">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => viewMember(member)}
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200"
                              style={{
                                background: hasPlan ? 'rgba(59,130,246,0.1)' : '#0a0a0a',
                                border: `1px solid ${hasPlan ? 'rgba(59,130,246,0.3)' : '#1a1a1a'}`,
                                color: hasPlan ? '#3B82F6' : 'rgba(255,255,255,0.3)',
                              }}
                            >
                              {hasPlan ? 'View Plans' : 'No Plans'}
                            </button>
                            <button
                              onClick={() => {
                                if (removingId === member.id) return
                                if (confirmingId === member.id) {
                                  deleteMember(member)
                                } else {
                                  setConfirmingId(member.id)
                                  setTimeout(() => setConfirmingId(c => (c === member.id ? null : c)), 4000)
                                }
                              }}
                              disabled={removingId === member.id}
                              title="Remove member"
                              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap"
                              style={{
                                background: confirmingId === member.id ? '#f87171' : 'rgba(248,113,113,0.08)',
                                border: '1px solid rgba(248,113,113,0.4)',
                                color: confirmingId === member.id ? '#000' : '#f87171',
                              }}
                            >
                              {removingId === member.id ? '…' : confirmingId === member.id ? 'Confirm?' : 'Remove'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(4px)' }}
            onClick={() => setShowModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md rounded-2xl p-6"
              style={{ background: '#111', border: '1px solid #1a1a1a' }}
              onClick={e => e.stopPropagation()}
            >
              {createdCreds ? (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Member created ✅</h2>
                  <p className="text-white/40 text-sm mb-6">Share these login details with the member. They can change the password anytime via &ldquo;Forgot password&rdquo; on the login page.</p>

                  <div className="space-y-3 mb-6">
                    <div>
                      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Email</div>
                      <div className="px-4 py-3 rounded-xl font-mono text-sm break-all" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a', color: '#3B82F6' }}>{createdCreds.email}</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Temporary Password</div>
                      <div className="px-4 py-3 rounded-xl font-mono text-sm" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a', color: '#3B82F6' }}>{createdCreds.password}</div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => { navigator.clipboard.writeText(`Email: ${createdCreds.email}\nPassword: ${createdCreds.password}`); toast.success('Copied') }}
                      className="flex-1 py-3 rounded-xl text-white/80 text-sm font-medium"
                      style={{ border: '1px solid #1a1a1a' }}
                    >
                      Copy
                    </button>
                    <button
                      onClick={() => { setCreatedCreds(null); setShowModal(false) }}
                      className="flex-[2] py-3 rounded-xl font-bold text-black text-sm"
                      style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
                    >
                      Done
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Add New Member</h2>
                  <p className="text-white/40 text-sm mb-6">We'll create their account and show you their login details to share.</p>

                  <div className="space-y-4 mb-6">
                    <div>
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Full Name</label>
                      <input
                        type="text"
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        placeholder="Alex Johnson"
                        className="w-full px-4 py-3 rounded-xl text-white text-sm"
                        style={{ background: '#0a0a0a', border: '1px solid #1a1a1a', outline: 'none' }}
                        onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                        onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email Address</label>
                      <input
                        type="email"
                        value={newEmail}
                        onChange={e => setNewEmail(e.target.value)}
                        placeholder="alex@example.com"
                        className="w-full px-4 py-3 rounded-xl text-white text-sm"
                        style={{ background: '#0a0a0a', border: '1px solid #1a1a1a', outline: 'none' }}
                        onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                        onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                      />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowModal(false)}
                      className="flex-1 py-3 rounded-xl text-white/60 text-sm font-medium"
                      style={{ border: '1px solid #1a1a1a' }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={createMember}
                      disabled={creating}
                      className="flex-[2] py-3 rounded-xl font-bold text-black text-sm flex items-center justify-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
                    >
                      {creating ? (
                        <><LoadingSpinner size={16} /> Creating...</>
                      ) : (
                        'Create Member →'
                      )}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-end"
            style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
            onClick={() => { setSelectedMember(null); setMemberPlans(null) }}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="h-full w-full max-w-2xl overflow-y-auto"
              style={{ background: '#0a0a0a', borderLeft: '1px solid #1a1a1a' }}
              onClick={e => e.stopPropagation()}
            >
              <div
                className="sticky top-0 px-6 py-4 flex items-center justify-between"
                style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(10,10,10,0.95)', backdropFilter: 'blur(12px)' }}
              >
                <div>
                  <h2 className="font-syne font-bold text-white">{selectedMember.name}</h2>
                  <p className="text-white/30 text-xs">{selectedMember.email}</p>
                </div>
                <button
                  onClick={() => { setSelectedMember(null); setMemberPlans(null) }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white transition-colors"
                  style={{ background: '#111' }}
                >
                  ✕
                </button>
              </div>

              <div className="p-6">
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {[
                    { label: 'Goal', value: selectedMember.primary_goal ? goalLabels[selectedMember.primary_goal] : '—' },
                    { label: 'Experience', value: selectedMember.training_experience ? expLabels[selectedMember.training_experience] : '—' },
                    { label: 'InBody Score', value: selectedMember.inbody_reports?.[0]?.inbody_score?.toString() || '—' },
                    { label: 'Body Fat', value: selectedMember.inbody_reports?.[0]?.body_fat_percentage ? `${selectedMember.inbody_reports[0].body_fat_percentage}%` : '—' },
                  ].map((item, i) => (
                    <div key={i} className="rounded-xl p-3" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                      <div className="text-white/30 text-xs mb-1">{item.label}</div>
                      <div className="text-white font-mono font-bold text-sm">{item.value}</div>
                    </div>
                  ))}
                </div>

                {loadingPlans ? (
                  <div className="flex items-center justify-center py-12">
                    <LoadingSpinner size={32} />
                  </div>
                ) : memberPlans ? (
                  <div className="space-y-3">
                    <div className="flex gap-1 p-1 rounded-2xl" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                      {(['assessment', 'workout', 'nutrition'] as const).map(t => (
                        <button
                          key={t}
                          onClick={() => setPlanTab(t)}
                          className="flex-1 py-2 rounded-xl text-xs font-semibold capitalize transition-all"
                          style={{
                            background: planTab === t ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : 'transparent',
                            color: planTab === t ? '#000' : 'rgba(255,255,255,0.5)',
                          }}
                        >
                          {t === 'assessment' ? 'Assessment' : t === 'workout' ? 'Workout' : 'Nutrition'}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2">
                      {planTab === 'assessment' && <AssessmentTab assessment={memberPlans.assessment} />}
                      {planTab === 'workout' && <WorkoutTab workoutPlan={memberPlans.workout} isFree={false} />}
                      {planTab === 'nutrition' && <NutritionTab nutritionPlan={memberPlans.nutrition} />}
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-white/30">
                    <div className="text-3xl mb-3">📋</div>
                    <p>No plans generated yet for this member.</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
