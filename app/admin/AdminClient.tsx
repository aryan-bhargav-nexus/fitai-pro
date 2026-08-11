'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect } from '@/lib/analytics/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import AssessmentTab from '@/components/member/AssessmentTab'
import WorkoutTab from '@/components/member/WorkoutTab'
import NutritionTab from '@/components/member/NutritionTab'
import DataRequestsPanel from '@/components/admin/DataRequestsPanel'
import { BILLING_PLANS } from '@/lib/billing/plans'
import Sidebar, { type SidebarNavItem } from '@/components/shell/Sidebar'
import StatCard from '@/components/ui/StatCard'
import {
  LayoutDashboard, Boxes, Dumbbell, Users2, Settings,
  Building2, Users, ClipboardList, ShieldAlert, TriangleAlert, Bot, Lock, Salad,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const ADMIN_NAV_ITEMS: SidebarNavItem[] = [
  { href: '/admin', label: 'Console', icon: LayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: Boxes },
  { href: '/admin/trainer', label: 'Trainer admin', icon: Dumbbell },
  { href: '/admin/individual', label: 'Individual admin', icon: Users2 },
]
const ADMIN_SECONDARY_NAV_ITEMS: SidebarNavItem[] = [
  { href: '/admin/settings', label: 'Settings', icon: Settings },
]

const PLAN_LABEL: Record<string, string> = Object.fromEntries(
  BILLING_PLANS.map(p => [p.key, p.label])
)

// Classify how a member is enrolled: free preview/demo vs a paid subscription.
function accessInfo(m: { plan_tier: string | null; subscription_status: string | null }) {
  const tier = m.plan_tier || 'free'
  const status = m.subscription_status || ''
  if (tier === 'free' || tier === '') {
    return { label: 'Free demo', tone: 'free' as const }
  }
  const planName = PLAN_LABEL[tier] || tier
  if (status === 'active') return { label: `Paid · ${planName}`, tone: 'paid' as const }
  if (status === 'past_due') return { label: `Past due · ${planName}`, tone: 'warn' as const }
  if (status === 'cancelled') return { label: `Cancelled · ${planName}`, tone: 'warn' as const }
  // Chose a paid tier but the webhook hasn't confirmed payment yet.
  return { label: `Pending · ${planName}`, tone: 'pending' as const }
}

const accessStyle: Record<string, { bg: string; color: string; border: string }> = {
  free: { bg: 'rgb(var(--color-surface))', color: 'rgb(var(--color-fg) / 0.45)', border: 'rgb(var(--color-border))' },
  paid: { bg: 'rgba(34,197,94,0.1)', color: '#4ade80', border: 'rgba(34,197,94,0.25)' },
  pending: { bg: 'rgba(234,179,8,0.1)', color: '#eab308', border: 'rgba(234,179,8,0.25)' },
  warn: { bg: 'rgba(249,115,22,0.1)', color: '#fb923c', border: 'rgba(249,115,22,0.25)' },
}

interface Gym {
  id: string
  name: string
  owner_id: string
  status: 'active' | 'inactive'
  created_at: string
  profiles?: { name: string; email: string }
}

interface Member {
  id: string
  user_id: string
  name: string
  email: string
  role: string
  gym_id: string | null
  onboarding_complete: boolean
  created_at: string
  plan_tier: string | null
  subscription_status: string | null
  gyms?: { name: string }
}

interface Prompt {
  id: string
  name: string
  system_prompt: string
  created_at: string
}

interface PlanRow {
  id: string
  member_id: string
  generated_at: string
  trainer_assessment: string
  workout_plan: string
  nutrition_plan: string
  profiles?: { name: string; email: string; gyms?: { name: string } }
}

interface ActivityRow {
  member_id: string
  name: string
  email: string
  gymName: string
  planCount: number
  inbodyCount: number
  lastGeneratedAt: string | null
  flagged: boolean
}

interface ErrorLog {
  id: string
  source: string
  message: string
  severity: 'warning' | 'error' | 'critical'
  context: Record<string, unknown> | null
  resolved: boolean
  created_at: string
}

interface Props {
  gyms: Gym[]
  members: Member[]
  prompts: Prompt[]
  plans: PlanRow[]
  activity: ActivityRow[]
  errors: ErrorLog[]
  totalGenerations: number
  flagThreshold: number
  myOnboardingComplete: boolean
}

type Tab = 'gyms' | 'members' | 'plans' | 'abuse' | 'alerts' | 'prompts' | 'privacy'

const prettyJson = (s: string) => {
  try { return JSON.stringify(JSON.parse(s), null, 2) } catch { return s }
}

const severityStyle: Record<string, { bg: string; color: string; border: string }> = {
  warning: { bg: 'rgba(234,179,8,0.1)', color: '#eab308', border: 'rgba(234,179,8,0.25)' },
  error: { bg: 'rgba(249,115,22,0.1)', color: '#fb923c', border: 'rgba(249,115,22,0.25)' },
  critical: { bg: 'rgb(var(--color-danger) / 0.12)', color: 'rgb(var(--color-danger))', border: 'rgb(var(--color-danger) / 0.3)' },
}

export default function AdminClient({
  gyms: initGyms, members, prompts: initPrompts,
  plans, activity, errors: initErrors, totalGenerations, flagThreshold,
  myOnboardingComplete,
}: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [activeTab, setActiveTab] = useState<Tab>('gyms')
  const [gyms, setGyms] = useState(initGyms)
  const [prompts, setPrompts] = useState(initPrompts)
  const [errors, setErrors] = useState(initErrors)
  const [showCreateGym, setShowCreateGym] = useState(false)
  const [gymName, setGymName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null)
  const [savingPrompt, setSavingPrompt] = useState(false)
  const [search, setSearch] = useState('')
  const [viewPlan, setViewPlan] = useState<PlanRow | null>(null)
  const [planTab, setPlanTab] = useState<'assessment' | 'workout' | 'nutrition'>('assessment')
  const [showFlaggedOnly, setShowFlaggedOnly] = useState(false)
  const [hideResolved, setHideResolved] = useState(true)
  const [memberList, setMemberList] = useState(members)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [confirmingGymId, setConfirmingGymId] = useState<string | null>(null)
  const [togglingGymId, setTogglingGymId] = useState<string | null>(null)
  const [pendingPrivacyCount, setPendingPrivacyCount] = useState(0)

  const flaggedCount = activity.filter(a => a.flagged).length
  const errors24h = errors.filter(e => Date.now() - new Date(e.created_at).getTime() < 86_400_000).length
  const unresolvedCount = errors.filter(e => !e.resolved).length

  const signOut = async () => {
    // Full navigation through the server sign-out route so the auth cookies are
    // actually cleared (a soft router.push left the session alive).
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  const deleteMember = async (m: Member) => {
    setConfirmingId(null)
    setRemovingId(m.id)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/delete-member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ profileId: m.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to remove account')
      setMemberList(prev => prev.filter(x => x.id !== m.id))
      toast.success(
        m.role === 'gym_owner' ? `${m.name} and their gym removed` : `${m.name} removed`
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove account')
    } finally {
      setRemovingId(null)
    }
  }

  const createGym = async () => {
    if (!gymName.trim() || !ownerName.trim() || !ownerEmail.trim()) {
      toast.error('Name, owner and email are required')
      return
    }
    if (ownerPassword.trim() && ownerPassword.trim().length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    setCreating(true)
    try {
      // Pass a fresh access token explicitly so the request authenticates even
      // if the cookie session is momentarily stale.
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/create-gym', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          gymName,
          ownerName,
          ownerEmail,
          password: ownerPassword.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      toast.success(
        ownerPassword.trim()
          ? 'Gym created — owner can log in with the password you set.'
          : 'Gym created — a temporary password was emailed to the owner.'
      )
      setShowCreateGym(false)
      setGymName(''); setOwnerName(''); setOwnerEmail(''); setOwnerPassword('')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create gym')
    } finally {
      setCreating(false)
    }
  }

  const toggleGymStatus = async (gym: Gym) => {
    setConfirmingGymId(null)
    const newStatus = gym.status === 'active' ? 'inactive' : 'active'
    setTogglingGymId(gym.id)
    const { error } = await supabase.from('gyms').update({ status: newStatus }).eq('id', gym.id)
    setTogglingGymId(null)
    if (error) { toast.error('Failed to update status'); return }
    setGyms(prev => prev.map(g => g.id === gym.id ? { ...g, status: newStatus } : g))
    toast.success(`Gym ${newStatus}`)
  }

  const savePrompt = async () => {
    if (!editingPrompt) return
    setSavingPrompt(true)
    const { error } = await supabase
      .from('ai_prompts')
      .update({ system_prompt: editingPrompt.system_prompt })
      .eq('id', editingPrompt.id)
    if (error) { toast.error('Failed to save'); setSavingPrompt(false); return }
    setPrompts(prev => prev.map(p => p.id === editingPrompt.id ? editingPrompt : p))
    setEditingPrompt(null)
    toast.success('Prompt saved!')
    setSavingPrompt(false)
  }

  const resolveError = async (id: string) => {
    const { error } = await supabase.from('error_logs').update({ resolved: true }).eq('id', id)
    if (error) { toast.error('Failed to update'); return }
    setErrors(prev => prev.map(e => e.id === id ? { ...e, resolved: true } : e))
    toast.success('Marked resolved')
  }

  const filteredMembers = memberList.filter(m =>
    m.name?.toLowerCase().includes(search.toLowerCase()) ||
    m.email?.toLowerCase().includes(search.toLowerCase()) ||
    m.gyms?.name?.toLowerCase().includes(search.toLowerCase())
  )

  const visibleActivity = showFlaggedOnly ? activity.filter(a => a.flagged) : activity
  const visibleErrors = hideResolved ? errors.filter(e => !e.resolved) : errors

  const tabs: { id: Tab; label: string; icon: LucideIcon; count: number; alert?: boolean }[] = [
    { id: 'gyms', label: 'Gyms', icon: Building2, count: gyms.length },
    { id: 'members', label: 'Members', icon: Users, count: members.length },
    { id: 'plans', label: 'Plans', icon: ClipboardList, count: plans.length },
    { id: 'abuse', label: 'Abuse Watch', icon: ShieldAlert, count: flaggedCount, alert: flaggedCount > 0 },
    { id: 'alerts', label: 'Alerts', icon: TriangleAlert, count: unresolvedCount, alert: unresolvedCount > 0 },
    { id: 'prompts', label: 'AI Prompts', icon: Bot, count: prompts.length },
    { id: 'privacy', label: 'Privacy Requests', icon: Lock, count: pendingPrivacyCount, alert: pendingPrivacyCount > 0 },
  ]

  return (
    <div className="min-h-screen flex" style={{ background: 'rgb(var(--color-background))' }}>
      <Sidebar
        context="gym"
        logoLabel="VYTAL ADMIN"
        items={ADMIN_NAV_ITEMS}
        secondaryItems={ADMIN_SECONDARY_NAV_ITEMS}
        userName="Super Admin"
        userSubtitle="Platform"
        userInitial="A"
      />
      <div className="flex-1 min-w-0">
      <header
        className="sticky top-0 z-40 px-4 sm:px-6 py-4"
        style={{ borderBottom: '1px solid rgb(var(--color-border))', background: 'rgb(var(--color-background))' }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <div className="flex flex-col leading-tight shrink-0">
              <div className="font-syne font-black text-2xl" style={{ color: 'rgb(var(--color-fg))' }}>
                Vytal
              </div>
            </div>
            <span
              className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-xs font-semibold shrink-0"
              style={{ background: 'rgb(var(--color-danger) / 0.1)', color: 'rgb(var(--color-danger))', border: '1px solid rgb(var(--color-danger) / 0.2)' }}
            >
              Super Admin
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/admin/demo-generator"
              className="px-3 py-1.5 rounded-xl text-sm text-white/60 hover:text-white transition-colors whitespace-nowrap"
              style={{ border: '1px solid rgb(var(--color-border))' }}
            >
              Demo Gym Generator
            </a>
            <a
              href={myOnboardingComplete ? '/member-dashboard' : '/onboard'}
              className="px-3 py-1.5 rounded-xl text-sm text-white/60 hover:text-white transition-colors whitespace-nowrap"
              style={{ border: '1px solid rgb(var(--color-border))' }}
            >
              {myOnboardingComplete ? 'My plan →' : 'Create my plan →'}
            </a>
            <button
              onClick={signOut}
              className="px-3 py-1.5 rounded-xl text-sm text-white/40 hover:text-white transition-colors whitespace-nowrap"
              style={{ border: '1px solid rgb(var(--color-border))' }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="font-syne font-black text-3xl text-white mb-1">Admin Panel</h1>
          <p className="text-white/40">Manage gyms, members, plans, abuse and system alerts</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
          {[
            { label: 'Gyms', value: gyms.length },
            { label: 'Active', value: gyms.filter(g => g.status === 'active').length },
            { label: 'Members', value: members.filter(m => m.role === 'member').length },
            { label: 'Free demo', value: members.filter(m => m.role === 'member' && accessInfo(m).tone === 'free').length },
            { label: 'Paid', value: members.filter(m => accessInfo(m).tone === 'paid').length },
            { label: 'Gym Owners', value: members.filter(m => m.role === 'gym_owner').length },
            { label: 'Generations', value: totalGenerations },
            { label: 'Flagged', value: flaggedCount, danger: flaggedCount > 0 },
            { label: 'Errors 24h', value: errors24h, danger: errors24h > 0 },
            { label: 'Prompts', value: prompts.length },
          ].map((s, i) => (
            <StatCard
              key={i}
              context="gym"
              label={s.label}
              value={s.value}
              deltaTone={s.danger ? 'danger' : undefined}
              delta={s.danger && s.value > 0 ? 'needs review' : undefined}
            />
          ))}
        </div>

        <div className="flex gap-1 mb-6 p-1 rounded-2xl overflow-x-auto" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap"
              style={{
                background: activeTab === tab.id ? 'rgb(var(--color-surface-elevated))' : 'transparent',
                color: activeTab === tab.id ? 'rgb(var(--color-fg))' : 'rgb(var(--color-fg) / 0.5)',
              }}
            >
              <tab.icon size={15} aria-hidden="true" /> {tab.label}
              <span
                className="text-xs font-mono px-1.5 py-0.5 rounded-full"
                style={{
                  background: tab.alert ? 'rgb(var(--color-danger) / 0.15)' : 'rgb(var(--color-background))',
                  color: tab.alert ? 'rgb(var(--color-danger))' : 'rgb(var(--color-fg) / 0.4)',
                }}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {activeTab === 'gyms' && (
          <div className="rounded-2xl overflow-hidden" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
            <div className="p-6 flex items-center justify-between" style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
              <h2 className="font-syne font-bold text-white">All Gyms</h2>
              <button
                onClick={() => setShowCreateGym(true)}
                className="px-4 py-2 rounded-xl font-semibold text-sm"
                style={{ background: '#F5F5F7', color: '#0E0E10' }}
              >
                + Add Gym
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
                    {['Gym Name', 'Owner', 'Status', 'Created', ''].map((h, i) => (
                      <th key={i} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgb(var(--color-fg) / 0.3)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {gyms.map((gym, i) => (
                    <tr key={gym.id} style={{ borderBottom: i < gyms.length - 1 ? '1px solid rgb(var(--color-border))' : 'none' }}>
                      <td className="px-6 py-4 font-medium text-white">{gym.name}</td>
                      <td className="px-6 py-4 text-white/60 text-sm">
                        <div>{(gym.profiles as any)?.name || '—'}</div>
                        <div className="text-white/30 text-xs">{(gym.profiles as any)?.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-semibold"
                          style={{
                            background: gym.status === 'active' ? 'rgba(34,197,94,0.1)' : 'rgb(var(--color-danger) / 0.1)',
                            color: gym.status === 'active' ? '#4ade80' : 'rgb(var(--color-danger))',
                            border: `1px solid ${gym.status === 'active' ? 'rgba(34,197,94,0.2)' : 'rgb(var(--color-danger) / 0.2)'}`,
                          }}
                        >
                          {gym.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-white/40 text-sm">{new Date(gym.created_at).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => {
                            if (togglingGymId === gym.id) return
                            if (gym.status !== 'active') { toggleGymStatus(gym); return }
                            if (confirmingGymId === gym.id) toggleGymStatus(gym)
                            else { setConfirmingGymId(gym.id); setTimeout(() => setConfirmingGymId(c => (c === gym.id ? null : c)), 4000) }
                          }}
                          disabled={togglingGymId === gym.id}
                          title={gym.status === 'active' ? 'Deactivate gym (owner and members lose access)' : 'Reactivate gym'}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200"
                          style={{
                            background: confirmingGymId === gym.id ? 'rgb(var(--color-danger))' : 'transparent',
                            border: `1px solid ${confirmingGymId === gym.id ? 'rgb(var(--color-danger))' : 'rgb(var(--color-border))'}`,
                            color: confirmingGymId === gym.id ? '#000' : 'rgb(var(--color-fg) / 0.4)',
                          }}
                        >
                          {togglingGymId === gym.id
                            ? '…'
                            : confirmingGymId === gym.id
                              ? 'Confirm?'
                              : gym.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="rounded-2xl overflow-hidden" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
            <div className="p-6 flex items-center justify-between" style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
              <h2 className="font-syne font-bold text-white">All Members</h2>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border))' }}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <circle cx="6" cy="6" r="5" stroke="rgb(var(--color-fg) / 0.3)" strokeWidth="1.5" />
                  <path d="M10 10L13 13" stroke="rgb(var(--color-fg) / 0.3)" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  placeholder="Search..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="bg-transparent text-white text-sm outline-none placeholder:text-white/20 w-36"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
                    {['Name', 'Email', 'Role', 'Access', 'Gym', 'Status', 'Joined', 'Actions'].map((h, i) => (
                      <th key={i} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgb(var(--color-fg) / 0.3)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m, i) => (
                    <tr key={m.id} style={{ borderBottom: i < filteredMembers.length - 1 ? '1px solid rgb(var(--color-border))' : 'none' }}>
                      <td className="px-6 py-4 font-medium text-white">{m.name}</td>
                      <td className="px-6 py-4 text-white/50 text-sm">{m.email}</td>
                      <td className="px-6 py-4">
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-semibold"
                          style={{
                            background: m.role === 'gym_owner' ? 'rgb(var(--color-accent) / 0.1)' : 'rgb(var(--color-surface))',
                            color: m.role === 'gym_owner' ? 'rgb(var(--color-accent))' : 'rgb(var(--color-fg) / 0.4)',
                            border: `1px solid ${m.role === 'gym_owner' ? 'rgb(var(--color-accent) / 0.2)' : 'rgb(var(--color-border))'}`,
                          }}
                        >
                          {m.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {(() => {
                          const acc = accessInfo(m)
                          const st = accessStyle[acc.tone]
                          return (
                            <span
                              className="px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
                              style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}
                            >
                              {acc.label}
                            </span>
                          )
                        })()}
                      </td>
                      <td className="px-6 py-4 text-white/40 text-sm">{(m.gyms as any)?.name || '—'}</td>
                      <td className="px-6 py-4">
                        <span className={`text-xs ${m.onboarding_complete ? 'text-green-400' : 'text-white/30'}`}>
                          {m.onboarding_complete ? 'Onboarded' : 'Pending'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-white/30 text-sm">{new Date(m.created_at).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        {m.role !== 'super_admin' ? (
                          <button
                            onClick={() => {
                              if (removingId === m.id) return
                              if (confirmingId === m.id) deleteMember(m)
                              else { setConfirmingId(m.id); setTimeout(() => setConfirmingId(c => (c === m.id ? null : c)), 4000) }
                            }}
                            disabled={removingId === m.id}
                            title={m.role === 'gym_owner' ? 'Remove gym owner (also deletes their gym and its members)' : 'Remove member'}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200"
                            style={{
                              background: confirmingId === m.id ? 'rgb(var(--color-danger))' : 'rgb(var(--color-danger) / 0.08)',
                              border: '1px solid rgb(var(--color-danger) / 0.4)',
                              color: confirmingId === m.id ? '#000' : 'rgb(var(--color-danger))',
                            }}
                          >
                            {removingId === m.id
                              ? '…'
                              : confirmingId === m.id
                                ? (m.role === 'gym_owner' ? 'Delete gym?' : 'Confirm?')
                                : 'Remove'}
                          </button>
                        ) : (
                          <span className="text-white/20 text-sm">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'plans' && (
          <div className="rounded-2xl overflow-hidden" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
            <div className="p-6" style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
              <h2 className="font-syne font-bold text-white">Generated Plans</h2>
              <p className="text-white/30 text-xs mt-1">Most recent {plans.length} generations. Click any row to read the full assessment, workout and nutrition plan.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
                    {['Member', 'Gym', 'Generated', ''].map((h, i) => (
                      <th key={i} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgb(var(--color-fg) / 0.3)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {plans.map((p, i) => (
                    <tr key={p.id} className="hover:bg-white/[0.02] cursor-pointer" style={{ borderBottom: i < plans.length - 1 ? '1px solid rgb(var(--color-border))' : 'none' }} onClick={() => { setPlanTab('assessment'); setViewPlan(p) }}>
                      <td className="px-6 py-4 font-medium text-white">
                        {p.profiles?.name || '—'}
                        <div className="text-white/30 text-xs">{p.profiles?.email}</div>
                      </td>
                      <td className="px-6 py-4 text-white/40 text-sm">{p.profiles?.gyms?.name || '—'}</td>
                      <td className="px-6 py-4 text-white/40 text-sm">{new Date(p.generated_at).toLocaleString()}</td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-xs font-semibold" style={{ color: 'rgb(var(--color-accent))' }}>View →</span>
                      </td>
                    </tr>
                  ))}
                  {plans.length === 0 && (
                    <tr><td colSpan={4} className="px-6 py-10 text-center text-white/30">No plans generated yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'abuse' && (
          <div className="rounded-2xl overflow-hidden" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
            <div className="p-6 flex items-center justify-between flex-wrap gap-3" style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
              <div>
                <h2 className="font-syne font-bold text-white">Abuse Watch</h2>
                <p className="text-white/30 text-xs mt-1">
                  Flags any member account with <strong style={{ color: 'rgb(var(--color-danger))' }}>{flagThreshold}+</strong> plan generations or BCA scans — a sign one login is being reused for many people. {flaggedCount} flagged.
                </p>
              </div>
              <button
                onClick={() => setShowFlaggedOnly(v => !v)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                style={{ border: '1px solid rgb(var(--color-border))', color: showFlaggedOnly ? 'rgb(var(--color-danger))' : 'rgb(var(--color-fg) / 0.4)' }}
              >
                {showFlaggedOnly ? 'Showing flagged only' : 'Show flagged only'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
                    {['Member', 'Gym', 'Plan gens', 'BCA scans', 'Last generated', 'Status'].map((h, i) => (
                      <th key={i} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgb(var(--color-fg) / 0.3)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleActivity.map((a, i) => (
                    <tr key={a.member_id} style={{ borderBottom: i < visibleActivity.length - 1 ? '1px solid rgb(var(--color-border))' : 'none', background: a.flagged ? 'rgb(var(--color-danger) / 0.05)' : 'transparent' }}>
                      <td className="px-6 py-4 font-medium text-white">
                        {a.name}
                        <div className="text-white/30 text-xs">{a.email}</div>
                      </td>
                      <td className="px-6 py-4 text-white/40 text-sm">{a.gymName}</td>
                      <td className="px-6 py-4 font-mono text-sm" style={{ color: a.planCount >= flagThreshold ? 'rgb(var(--color-danger))' : 'rgb(var(--color-fg) / 0.6)' }}>{a.planCount}</td>
                      <td className="px-6 py-4 font-mono text-sm" style={{ color: a.inbodyCount >= flagThreshold ? 'rgb(var(--color-danger))' : 'rgb(var(--color-fg) / 0.6)' }}>{a.inbodyCount}</td>
                      <td className="px-6 py-4 text-white/40 text-sm">{a.lastGeneratedAt ? new Date(a.lastGeneratedAt).toLocaleDateString() : '—'}</td>
                      <td className="px-6 py-4">
                        {a.flagged ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: 'rgb(var(--color-danger) / 0.12)', color: 'rgb(var(--color-danger))', border: '1px solid rgb(var(--color-danger) / 0.3)' }}>Flagged</span>
                        ) : (
                          <span className="text-xs text-white/25">OK</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {visibleActivity.length === 0 && (
                    <tr><td colSpan={6} className="px-6 py-10 text-center text-white/30">No accounts to show.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'alerts' && (
          <div className="rounded-2xl overflow-hidden" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
            <div className="p-6 flex items-center justify-between flex-wrap gap-3" style={{ borderBottom: '1px solid rgb(var(--color-border))' }}>
              <div>
                <h2 className="font-syne font-bold text-white">System Alerts</h2>
                <p className="text-white/30 text-xs mt-1">Errors captured across the app. Critical errors also email you at cpt.aryanbhargav@gmail.com. {unresolvedCount} unresolved.</p>
              </div>
              <button
                onClick={() => setHideResolved(v => !v)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                style={{ border: '1px solid rgb(var(--color-border))', color: 'rgb(var(--color-fg) / 0.4)' }}
              >
                {hideResolved ? 'Hiding resolved' : 'Showing all'}
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'rgb(var(--color-border))' }}>
              {visibleErrors.map(e => {
                const sv = severityStyle[e.severity] || severityStyle.error
                return (
                  <div key={e.id} className="p-5 flex items-start gap-4" style={{ borderBottom: '1px solid rgb(var(--color-border))', opacity: e.resolved ? 0.5 : 1 }}>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 mt-0.5" style={{ background: sv.bg, color: sv.color, border: `1px solid ${sv.border}` }}>
                      {e.severity}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm text-white">{e.source}</span>
                        <span className="text-white/25 text-xs">{new Date(e.created_at).toLocaleString()}</span>
                      </div>
                      <div className="text-white/50 text-sm mt-1 break-words">{e.message}</div>
                      {e.context && (
                        <div className="text-white/25 text-xs font-mono mt-1">{JSON.stringify(e.context)}</div>
                      )}
                    </div>
                    {!e.resolved && (
                      <button onClick={() => resolveError(e.id)} className="px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0" style={{ border: '1px solid rgb(var(--color-border))', color: 'rgb(var(--color-fg) / 0.4)' }}>
                        Resolve
                      </button>
                    )}
                  </div>
                )
              })}
              {visibleErrors.length === 0 && (
                <div className="p-10 text-center text-white/30">No {hideResolved ? 'unresolved ' : ''}errors. All clear.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'prompts' && (
          <div className="space-y-4">
            {prompts.map(prompt => (
              <div key={prompt.id} className="rounded-2xl p-6" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-syne font-bold text-white">{prompt.name}</h3>
                    <p className="text-white/30 text-xs mt-0.5">Click edit to modify what Gemini generates</p>
                  </div>
                  <button
                    onClick={() => setEditingPrompt(editingPrompt?.id === prompt.id ? null : { ...prompt })}
                    className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: editingPrompt?.id === prompt.id ? 'rgb(var(--color-accent) / 0.15)' : 'rgb(var(--color-surface))',
                      border: '1px solid rgb(var(--color-accent) / 0.3)',
                      color: 'rgb(var(--color-accent))',
                    }}
                  >
                    {editingPrompt?.id === prompt.id ? 'Cancel' : 'Edit'}
                  </button>
                </div>
                {editingPrompt?.id === prompt.id ? (
                  <div>
                    <textarea
                      value={editingPrompt.system_prompt}
                      onChange={e => setEditingPrompt({ ...editingPrompt, system_prompt: e.target.value })}
                      rows={10}
                      className="w-full px-4 py-3 rounded-xl text-white/80 text-sm font-mono resize-none mb-3"
                      style={{ background: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-accent) / 0.3)', outline: 'none', lineHeight: 1.6 }}
                    />
                    <button
                      onClick={savePrompt}
                      disabled={savingPrompt}
                      className="px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2"
                      style={{ background: '#F5F5F7', color: '#0E0E10' }}
                    >
                      {savingPrompt ? <><LoadingSpinner size={16} /> Saving...</> : 'Save Prompt'}
                    </button>
                  </div>
                ) : (
                  <pre
                    className="text-white/40 text-xs font-mono leading-relaxed max-h-32 overflow-hidden relative"
                    style={{ background: 'rgb(var(--color-surface))', padding: '12px', borderRadius: '10px', border: '1px solid rgb(var(--color-border))' }}
                  >
                    {prompt.system_prompt.substring(0, 300)}...
                    <div className="absolute bottom-0 left-0 right-0 h-8" style={{ background: 'linear-gradient(to bottom, transparent, rgb(var(--color-surface)))' }} />
                  </pre>
                )}
              </div>
            ))}
            {prompts.length === 0 && (
              <div className="rounded-2xl p-10 text-center" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
                <p className="text-white/30">No AI prompts found. They will appear after running the database setup.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'privacy' && <DataRequestsPanel onPendingCountChange={setPendingPrivacyCount} />}
      </div>

      {/* Plan viewer modal */}
      <AnimatePresence>
        {viewPlan && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)' }}
            onClick={() => setViewPlan(null)}
          >
            <motion.div
              initial={{ scale: 0.96 }} animate={{ scale: 1 }} exit={{ scale: 0.96 }}
              className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl p-6"
              style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="font-syne font-bold text-xl text-white">{viewPlan.profiles?.name || 'Member'}</h2>
                  <p className="text-white/40 text-sm">{viewPlan.profiles?.gyms?.name || '—'} · {new Date(viewPlan.generated_at).toLocaleString()}</p>
                </div>
                <button onClick={() => setViewPlan(null)} className="text-white/40 hover:text-white text-sm px-3 py-1.5 rounded-xl" style={{ border: '1px solid rgb(var(--color-border))' }}>Close</button>
              </div>

              {/* Same tabbed view a client sees */}
              <div className="flex gap-1 mb-5 p-1 rounded-2xl inline-flex" style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}>
                {([
                  { id: 'assessment' as const, label: 'Assessment', icon: ClipboardList },
                  { id: 'workout' as const, label: 'Workout', icon: Dumbbell },
                  { id: 'nutrition' as const, label: 'Nutrition', icon: Salad },
                ]).map(t => (
                  <button
                    key={t.id}
                    onClick={() => setPlanTab(t.id)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: planTab === t.id ? 'rgb(var(--color-surface-elevated))' : 'transparent',
                      color: planTab === t.id ? 'rgb(var(--color-fg))' : 'rgb(var(--color-fg) / 0.5)',
                    }}
                  >
                    <t.icon size={14} aria-hidden="true" /><span>{t.label}</span>
                  </button>
                ))}
              </div>

              {planTab === 'assessment' && <AssessmentTab assessment={viewPlan.trainer_assessment} />}
              {planTab === 'workout' && <WorkoutTab workoutPlan={viewPlan.workout_plan} />}
              {planTab === 'nutrition' && <NutritionTab nutritionPlan={viewPlan.nutrition_plan} />}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCreateGym && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(4px)' }}
            onClick={() => setShowCreateGym(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="w-full max-w-md rounded-2xl p-6"
              style={{ background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))' }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="font-syne font-bold text-xl text-white mb-6">Create New Gym</h2>
              <div className="space-y-4 mb-6">
                {[
                  { label: 'Gym Name', value: gymName, set: setGymName, placeholder: 'Elite Fitness London', hint: '' },
                  { label: 'Owner Name', value: ownerName, set: setOwnerName, placeholder: 'John Smith', hint: '' },
                  { label: 'Owner Email', value: ownerEmail, set: setOwnerEmail, placeholder: 'john@elitefitness.com', hint: '' },
                  { label: 'Password', value: ownerPassword, set: setOwnerPassword, placeholder: 'Set a password (optional)', hint: 'Leave blank to auto-generate and email a temporary password.' },
                ].map((f, i) => (
                  <div key={i}>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">{f.label}</label>
                    <input
                      type={f.label.includes('Email') ? 'email' : f.label === 'Password' ? 'text' : 'text'}
                      value={f.value}
                      onChange={e => f.set(e.target.value)}
                      placeholder={f.placeholder}
                      className="w-full px-4 py-3 rounded-xl text-white text-sm"
                      style={{ background: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border))', outline: 'none' }}
                      onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                      onBlur={e => (e.target.style.borderColor = 'rgb(var(--color-border))')}
                    />
                    {f.hint && <p className="text-white/30 text-xs mt-1.5">{f.hint}</p>}
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowCreateGym(false)}
                  className="flex-1 py-3 rounded-xl text-white/60 text-sm"
                  style={{ border: '1px solid rgb(var(--color-border))' }}
                >
                  Cancel
                </button>
                <button
                  onClick={createGym}
                  disabled={creating}
                  className="flex-[2] py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  style={{ background: '#F5F5F7', color: '#0E0E10' }}
                >
                  {creating ? <><LoadingSpinner size={16} /> Creating...</> : 'Create Gym →'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  )
}
