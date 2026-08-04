'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import PendingCheckins from '@/components/gym/PendingCheckins'
import IntelligenceFeed from '@/components/gym/IntelligenceFeed'
import type { IntelligenceFeedItem } from '@/lib/intelligence/types'
import type { Profile } from '@/types'
import { getLabels } from '@/lib/audience-labels'
import { MOTION_STANDARD } from '@/lib/motion'
import { resolveBrandTokens } from '@/lib/design/theme'
import { Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell } from '@/components/ui/Table'
import { Tabs } from '@/components/ui/Tabs'
import EmptyState from '@/components/ui/EmptyState'
import DropdownMenu from '@/components/ui/DropdownMenu'
import CoachTip from '@/components/ui/CoachTip'
import Checkbox from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import Pagination from '@/components/ui/Pagination'
import GymShell from '@/components/gym/GymShell'
import { useSortableColumns } from '@/lib/hooks/useSortableColumns'

interface MemberRow {
  id: string
  name: string
  email: string
  primary_goal: string | null
  training_experience: string | null
  created_at: string
  // Latest report only (query orders + limits this embed per-member server-
  // side) — not full history. smm_kg dropped: never rendered here.
  inbody_reports: Array<{ inbody_score: number | null; body_fat_percentage: number | null }>
  // Existence-only (query limits this embed to 1 row per-member) — only
  // `.length > 0` is ever checked, never a specific plan's fields.
  plans: Array<{ id: string }>
}

interface AdaptationRequest {
  id: string
  adaptation_level: number
  proposal_text: string
  proposed_changes: Record<string, unknown> | null
  status: string
  created_at: string
  reviewed_at: string | null
  profiles: { id: string; name: string } | null
  plans: { id: string } | null
}

interface Props {
  // `.role` and `.gym_id` drive permissions/queries; `.name` is display-only
  // (GymShell's header/avatar initial — Milestone 2) — narrowed to match
  // (previously typed as the full `Profile`, but the page only ever
  // selected/needed these fields from the owner's row).
  ownerProfile: Pick<Profile, 'role' | 'gym_id' | 'name'>
  gymName: string
  audience?: string
  initialMembers: MemberRow[]
  trainers: { id: string; name: string }[]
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

const QR_LIFETIME = 60

export default function GymDashboardClient({ ownerProfile, gymName, audience = 'gym', initialMembers, trainers }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const L = getLabels(audience)
  const isOwner = ownerProfile.role === 'gym_owner'
  const tokens = resolveBrandTokens('gym')

  // --- top-level dashboard tab ---
  // The Action Centre ("Attention") is the landing experience (Session 2,
  // Part 3): "who needs me today" is the first thing an owner/trainer sees,
  // not the full roster — the roster is still one click away.
  const [dashTab, setDashTab] = useState<'intelligence' | 'members' | 'ai_queue'>('intelligence')

  // --- member list state ---
  const [members, setMembers] = useState(initialMembers)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  // Vytal OS Milestone 2 (§8) — lightweight client-side filters over the
  // roster already fetched; no new query. Full server-side pagination,
  // segments, and bulk actions are larger backend-adjacent work, out of
  // scope for this pass — see chat report.
  const [planStatusFilter, setPlanStatusFilter] = useState<'all' | 'has_plan' | 'no_plan'>('all')
  const [goalFilter, setGoalFilter] = useState<string>('all')

  // Vytal OS §8 — saved-filter segments. "No Plan Yet"/"New This Month" are
  // pure client-side presets over data already fetched; "Needs Attention"
  // additionally pulls the member ids already computed by the Intelligence
  // feed (§16) via one lightweight fetch, cached after first use — no new
  // backend, matching the audit's "3 of 4 presets buildable now" verdict.
  // ("Inactive 14+ Days" needs an attendance join the roster query doesn't
  // have — documented as a real backend gap, not built.)
  const [activeSegment, setActiveSegment] = useState<'none' | 'needs_attention' | 'no_plan' | 'new_this_month'>('none')
  const [needsAttentionIds, setNeedsAttentionIds] = useState<Set<string> | null>(null)
  const [loadingSegment, setLoadingSegment] = useState(false)
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 20

  // Vytal OS Milestone 5 (§8) — bulk row-selection, giving
  // POST /api/assign-trainer (backend-complete, previously zero UI call
  // sites) its first real consumer. Owner-only, matching the API's own
  // gym_owner-only check.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkReassigning, setBulkReassigning] = useState(false)

  // --- add member modal ---
  const [showModal, setShowModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [creating, setCreating] = useState(false)
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null)

  // --- add trainer modal ---
  const [showTrainerModal, setShowTrainerModal] = useState(false)
  const [trainerName, setTrainerName] = useState('')
  const [trainerEmail, setTrainerEmail] = useState('')
  const [creatingTrainer, setCreatingTrainer] = useState(false)
  const [trainerCreds, setTrainerCreds] = useState<{ email: string; password: string } | null>(null)

  // --- QR modal ---
  const [showQRModal, setShowQRModal] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrCountdown, setQrCountdown] = useState(QR_LIFETIME)
  const [generatingQR, setGeneratingQR] = useState(false)
  const qrIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const qrCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // --- AI queue state ---
  const [adaptationRequests, setAdaptationRequests] = useState<AdaptationRequest[]>([])
  const [loadingAIQueue, setLoadingAIQueue] = useState(false)
  const [reviewingId, setReviewingId] = useState<string | null>(null)

  const now0 = new Date()
  const filtered = members.filter(m => {
    const matchesSearch =
      m.name?.toLowerCase().includes(search.toLowerCase()) ||
      m.email?.toLowerCase().includes(search.toLowerCase())
    const matchesPlanStatus =
      planStatusFilter === 'all' ||
      (planStatusFilter === 'has_plan' ? (m.plans?.length ?? 0) > 0 : (m.plans?.length ?? 0) === 0)
    const matchesGoal = goalFilter === 'all' || m.primary_goal === goalFilter
    const matchesSegment =
      activeSegment === 'none' ? true :
      activeSegment === 'no_plan' ? (m.plans?.length ?? 0) === 0 :
      activeSegment === 'new_this_month' ? (() => {
        const d = new Date(m.created_at)
        return d.getMonth() === now0.getMonth() && d.getFullYear() === now0.getFullYear()
      })() :
      activeSegment === 'needs_attention' ? (needsAttentionIds?.has(m.id) ?? false) :
      true
    return matchesSearch && matchesPlanStatus && matchesGoal && matchesSegment
  })

  const memberSortAccessors = {
    name: (m: MemberRow) => m.name?.toLowerCase() ?? '',
    joined: (m: MemberRow) => m.created_at,
    score: (m: MemberRow) => m.inbody_reports?.[0]?.inbody_score ?? null,
  }
  const { sorted, toggleSort, ariaSortFor } = useSortableColumns(filtered, memberSortAccessors)
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginated = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const selectSegment = async (segment: typeof activeSegment) => {
    setPage(1)
    if (activeSegment === segment) { setActiveSegment('none'); return }
    setActiveSegment(segment)
    if (segment === 'needs_attention' && !needsAttentionIds) {
      setLoadingSegment(true)
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/intelligence/feed', { headers: { Authorization: `Bearer ${session?.access_token}` } })
        const data = await res.json()
        if (res.ok) setNeedsAttentionIds(new Set((data.attention || []).map((i: { memberId: string }) => i.memberId)))
      } catch { /* segment just shows no matches on failure */ }
      finally { setLoadingSegment(false) }
    }
  }

  // Vytal OS Milestone 2 (§7) — "This Month" now carries a trend delta
  // against last month, computed from data already in `members` (no new
  // query), instead of a bare count with no sense of direction.
  const now = new Date()
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const thisMonthCount = members.filter(m => {
    const d = new Date(m.created_at)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
  const lastMonthCount = members.filter(m => {
    const d = new Date(m.created_at)
    return d.getMonth() === lastMonthDate.getMonth() && d.getFullYear() === lastMonthDate.getFullYear()
  }).length

  const stats = {
    total: members.length,
    plansGenerated: members.filter(m => m.plans?.length > 0).length,
    thisMonth: thisMonthCount,
    thisMonthDelta: thisMonthCount - lastMonthCount,
    avgScore: Math.round(
      (members.map(m => m.inbody_reports?.[0]?.inbody_score).filter((s): s is number => s != null) as number[])
        .reduce((a, b) => a + b, 0) /
      Math.max(members.filter(m => m.inbody_reports?.[0]?.inbody_score != null).length, 1)
    ),
  }

  // Vytal OS Milestone 4 (§7) — fetch once on mount, not only when the Plan
  // Review tab opens, so the "Pending Actions" count above the fold (header
  // copy, quick-action button, unified strip) reflects reality from first
  // paint instead of showing 0 until the user has already clicked into the
  // tab it's meant to summarize.
  useEffect(() => {
    fetchAIQueue()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Session 2 (performance pass) — the QR modal's two intervals were only
  // ever cleared from closeQRModal; an in-app navigation away while the
  // modal is open (sign-out, router.refresh()) left both running against
  // an unmounted component's state setters.
  useEffect(() => {
    return () => {
      if (qrIntervalRef.current) clearInterval(qrIntervalRef.current)
      if (qrCountdownRef.current) clearInterval(qrCountdownRef.current)
    }
  }, [])

  const fetchAIQueue = async () => {
    setLoadingAIQueue(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/adaptation?status=pending', {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setAdaptationRequests(data.requests || [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load AI queue')
    } finally { setLoadingAIQueue(false) }
  }

  const reviewAdaptation = async (requestId: string, action: 'approve' | 'reject') => {
    setReviewingId(requestId)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/adaptation', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ requestId, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast.success(action === 'approve' ? 'Plan updated!' : 'Rejected')
      setAdaptationRequests(prev => prev.filter(r => r.id !== requestId))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to review request')
    } finally { setReviewingId(null) }
  }

  // QR code generation
  const generateQR = async () => {
    setGeneratingQR(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/attendance/qr-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      // Generate QR image using dynamic import (browser-only)
      const QRCode = (await import('qrcode')).default
      const dataUrl = await QRCode.toDataURL(data.checkInUrl, {
        width: 280,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
      })
      setQrDataUrl(dataUrl)
      setQrCountdown(QR_LIFETIME)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate QR')
    } finally { setGeneratingQR(false) }
  }

  const openQRModal = async () => {
    setShowQRModal(true)
    await generateQR()

    // Countdown
    qrCountdownRef.current = setInterval(() => {
      setQrCountdown(c => {
        if (c <= 1) return 0
        return c - 1
      })
    }, 1000)

    // Auto-refresh 5s before expiry
    qrIntervalRef.current = setInterval(async () => {
      await generateQR()
    }, (QR_LIFETIME - 5) * 1000)
  }

  const closeQRModal = () => {
    setShowQRModal(false)
    setQrDataUrl(null)
    setQrCountdown(QR_LIFETIME)
    if (qrIntervalRef.current) clearInterval(qrIntervalRef.current)
    if (qrCountdownRef.current) clearInterval(qrCountdownRef.current)
  }

  const createMember = async () => {
    if (!newName.trim() || !newEmail.trim()) { toast.error('Please enter name and email'); return }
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
      setNewName(''); setNewEmail('')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create member')
    } finally { setCreating(false) }
  }

  const createTrainer = async () => {
    if (!trainerName.trim() || !trainerEmail.trim()) { toast.error('Please enter name and email'); return }
    setCreatingTrainer(true)
    try {
      const res = await fetch('/api/create-trainer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trainerName, email: trainerEmail, gymId: ownerProfile.gym_id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create trainer')
      toast.success('Trainer account created')
      setTrainerCreds({ email: trainerEmail, password: data.tempPassword })
      setTrainerName(''); setTrainerEmail('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create trainer')
    } finally { setCreatingTrainer(false) }
  }

  const deleteMember = async (member: MemberRow) => {
    setConfirmingId(null); setRemovingId(member.id)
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
    } finally { setRemovingId(null) }
  }

  // Bulk reassignment loops the single-member API (no bulk endpoint exists)
  // but the permission check that matters — gym_owner-only, same gym — is
  // already enforced server-side per call, so this stays safe even though
  // it's N requests instead of one.
  const bulkReassign = async (trainerId: string | null) => {
    setBulkReassigning(true)
    const ids = Array.from(selectedIds)
    let failures = 0
    for (const memberId of ids) {
      try {
        const res = await fetch('/api/assign-trainer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId, trainerId }),
        })
        if (!res.ok) failures++
      } catch { failures++ }
    }
    setBulkReassigning(false)
    setSelectedIds(new Set())
    if (failures === 0) toast.success(`Reassigned ${ids.length} member${ids.length === 1 ? '' : 's'}`)
    else toast.error(`Reassigned ${ids.length - failures}/${ids.length} — ${failures} failed`)
    router.refresh()
  }

  // Vytal OS Milestone 5 (§9) — the member drawer is now a routed page
  // (/gym-dashboard/members/[id]); both the Members table and the
  // Attention feed navigate there instead of opening client-state drawers.
  // Deep-linking into a specific tab (e.g. a nutrition-adherence signal
  // opening straight to Nutrition, per §7 Interaction Rules) is future
  // work — Overview links back to the Attention feed instead for now.
  const viewMember = (memberId: string) => router.push(`/gym-dashboard/members/${memberId}`)
  const openMemberFromIntelligence = (item: IntelligenceFeedItem) => viewMember(item.memberId)

  const signOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  const attentionCount = adaptationRequests.length

  // Vytal OS Milestone 2 (§18) — real actions only, no placeholder/fake
  // command entries. "Go to X" jumps the existing dashTab state (these are
  // client-state tabs, not routes yet — see GymShell's own comment); the
  // create-member/create-trainer commands reuse the exact same setters the
  // "+ Member"/"+ Trainer" buttons already call.
  const commandItems = [
    { id: 'go-attention', label: '🎯 Go to Attention', onSelect: () => setDashTab('intelligence') },
    { id: 'go-members', label: `👥 Go to ${L.members}`, onSelect: () => setDashTab('members') },
    { id: 'go-plan-review', label: '🤖 Go to Plan Review', onSelect: () => setDashTab('ai_queue') },
    ...(isOwner ? [
      { id: 'add-member', label: `+ ${L.addMember}`, onSelect: () => { setCreatedCreds(null); setShowModal(true) } },
      { id: 'add-trainer', label: '+ Add Trainer', onSelect: () => { setTrainerCreds(null); setShowTrainerModal(true) } },
    ] : []),
  ]

  return (
    <GymShell
      gymName={gymName}
      roleLabel={isOwner ? L.ownerRole : 'Trainer'}
      userName={ownerProfile.name || gymName}
      onSignOut={signOut}
      commandItems={commandItems}
    >
        {/* ── PAGE PURPOSE: "what needs my attention today?" ── */}
        <div className="mb-6">
          <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>{gymName}</h1>
          <p style={{ color: tokens.textMuted }}>
            {attentionCount > 0
              ? `${attentionCount} plan${attentionCount === 1 ? '' : 's'} waiting on your review · ${members.length} ${L.members.toLowerCase()}`
              : `Everything's on track · ${members.length} ${L.members.toLowerCase()}`}
          </p>
        </div>

        <div className="mb-6">
          <CoachTip context="gym" title={isOwner ? 'Today’s focus' : 'Coaching moment'}>
            {attentionCount > 0
              ? `Start with Plan Review — ${attentionCount} AI-proposed adaptation${attentionCount === 1 ? '' : 's'} need${attentionCount === 1 ? 's' : ''} your approval before members see them.`
              : 'No pending reviews right now. Check the Attention tab for members who may need a nudge or a check-in.'}
          </CoachTip>
        </div>

        {/* ── QUICK ACTIONS (§7) — the small set of things an owner/trainer
            actually does from here, every day; each button calls a handler
            that already exists (no new behaviour). ── */}
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            onClick={openQRModal}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
            style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
          >
            📱 Check-in QR
          </button>
          {attentionCount > 0 && (
            <button
              onClick={() => setDashTab('ai_queue')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
              style={{ background: `${tokens.warning}14`, border: `1px solid ${tokens.warning}40`, color: tokens.warning }}
            >
              🤖 Review {attentionCount} plan{attentionCount === 1 ? '' : 's'}
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => { setTrainerCreds(null); setShowTrainerModal(true) }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
              style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
            >
              + Trainer
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => { setCreatedCreds(null); setShowModal(true) }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-black"
              style={{ background: tokens.accentGradient }}
            >
              + {L.addMember}
            </button>
          )}
        </div>

        {/* ── PENDING ACTIONS (§7) — unifies check-in approvals and the AI
            Plan Review queue into one "things waiting on you" landmark, per
            spec §7/§27. The two queues keep their own detailed UI (the
            check-in list here, the full Plan Review cards in their tab)
            rather than being flattened into one list — but they now read as
            one region with one heading, and the Plan Review half is visible
            without switching tabs first. ── */}
        <div role="region" aria-label="Pending actions" className="mb-6 space-y-3">
          <PendingCheckins />
          {attentionCount > 0 && (
            <button
              onClick={() => setDashTab('ai_queue')}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left transition-colors"
              style={{ background: `${tokens.warning}0D`, border: `1px solid ${tokens.warning}33` }}
            >
              <span className="text-sm font-medium" style={{ color: tokens.textPrimary }}>
                🤖 {attentionCount} AI-proposed plan{attentionCount === 1 ? '' : 's'} waiting on your review
              </span>
              <span className="text-xs font-semibold shrink-0" style={{ color: tokens.warning }}>Review →</span>
            </button>
          )}
        </div>

        {/* ── ACTION CENTRE ── */}
        <div className="mb-6">
          <Tabs
            context="gym"
            value={dashTab}
            onValueChange={(v) => setDashTab(v as typeof dashTab)}
            items={[
              { value: 'intelligence', label: '🎯 Attention' },
              { value: 'members', label: `👥 ${L.members}` },
              { value: 'ai_queue', label: `🤖 Plan Review${attentionCount > 0 ? ` (${attentionCount})` : ''}` },
            ]}
          />
        </div>

        {/* ── OVERVIEW (secondary KPIs) ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          {[
            { label: `Total ${L.members}`, value: stats.total, icon: '👥', delta: null as number | null },
            { label: 'Plans Generated', value: stats.plansGenerated, icon: '📋', delta: null },
            { label: 'This Month', value: stats.thisMonth, icon: '📅', delta: stats.thisMonthDelta },
            { label: 'Avg BCA Score', value: stats.avgScore || '—', icon: '🏆', delta: null },
          ].map((s, i) => (
            <div key={i} className="rounded-2xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
              <div className="flex items-start justify-between">
                <div className="text-lg mb-1.5 opacity-80">{s.icon}</div>
                {s.delta !== null && s.delta !== 0 && (
                  <span
                    className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-full"
                    style={{ color: s.delta > 0 ? tokens.success : tokens.textMuted, background: s.delta > 0 ? `${tokens.success}14` : tokens.surfaceSubtle }}
                  >
                    {s.delta > 0 ? '↑' : '↓'} {Math.abs(s.delta)} vs last month
                  </span>
                )}
              </div>
              <div className="font-mono font-bold text-xl" style={{ color: tokens.textPrimary }}>{s.value}</div>
              <div className="text-xs mt-1" style={{ color: tokens.textMuted }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* ── MEMBERS TAB ── */}
        {dashTab === 'members' && (
          <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
            <div className="p-4 md:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
              <h2 className="font-syne font-bold text-lg" style={{ color: tokens.textPrimary }}>{L.members}</h2>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full sm:w-auto">
                <div className="flex items-center gap-2 w-full sm:w-auto min-w-0 px-3 py-2 rounded-xl" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0"><circle cx="6" cy="6" r="5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" /><path d="M10 10L13 13" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" /></svg>
                  <input type="text" placeholder={`Search ${L.members.toLowerCase()}...`} value={search} onChange={e => setSearch(e.target.value)} className="bg-transparent text-white text-sm outline-none placeholder:text-white/20 w-full sm:w-40 min-w-0" />
                </div>
                {isOwner && (
                  <button onClick={() => { setTrainerCreds(null); setShowTrainerModal(true) }} className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-sm whitespace-nowrap" style={{ background: `${tokens.accentSecondary}14`, border: `1px solid ${tokens.accentSecondary}40`, color: tokens.accentSecondary }}>+ Trainer</button>
                )}
                {isOwner && (
                  <button onClick={() => { setCreatedCreds(null); setShowModal(true) }} className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-black whitespace-nowrap" style={{ background: tokens.accentGradient, boxShadow: '0 0 16px rgba(59,130,246,0.3)' }}>+ {L.addMember}</button>
                )}
              </div>
            </div>

            {/* ── SEGMENTS (§8) — saved-filter presets over the already-fetched roster ── */}
            <div className="px-4 md:px-6 py-3 flex flex-wrap items-center gap-2" style={{ borderBottom: `1px solid ${tokens.border}` }}>
              <span className="text-[11px] uppercase tracking-wider font-semibold mr-1" style={{ color: tokens.textMuted }}>Segments</span>
              {([
                { id: 'needs_attention', label: loadingSegment && activeSegment === 'needs_attention' ? 'Needs Attention…' : 'Needs Attention' },
                { id: 'no_plan', label: 'No Plan Yet' },
                { id: 'new_this_month', label: 'New This Month' },
              ] as const).map(s => (
                <button
                  key={s.id}
                  onClick={() => selectSegment(s.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
                  style={activeSegment === s.id
                    ? { background: tokens.accentGradient, color: '#000' }
                    : { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* ── FILTERS (§8) — client-side over the already-fetched roster ── */}
            <div className="px-4 md:px-6 py-3 flex flex-wrap items-center gap-2" style={{ borderBottom: `1px solid ${tokens.border}` }}>
              <span className="text-[11px] uppercase tracking-wider font-semibold mr-1" style={{ color: tokens.textMuted }}>Plan</span>
              {([
                { id: 'all', label: 'All' },
                { id: 'has_plan', label: 'Has Plan' },
                { id: 'no_plan', label: 'No Plan Yet' },
              ] as const).map(f => (
                <button
                  key={f.id}
                  onClick={() => setPlanStatusFilter(f.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
                  style={planStatusFilter === f.id
                    ? { background: tokens.accentGradient, color: '#000' }
                    : { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}
                >
                  {f.label}
                </button>
              ))}
              <span className="text-[11px] uppercase tracking-wider font-semibold ml-3 mr-1" style={{ color: tokens.textMuted }}>Goal</span>
              <select
                value={goalFilter}
                onChange={e => setGoalFilter(e.target.value)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold outline-none"
                style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
              >
                <option value="all">All goals</option>
                {Object.entries(goalLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              {(planStatusFilter !== 'all' || goalFilter !== 'all') && (
                <button
                  onClick={() => { setPlanStatusFilter('all'); setGoalFilter('all'); setActiveSegment('none') }}
                  className="text-xs font-medium ml-1 underline underline-offset-2"
                  style={{ color: tokens.textMuted }}
                >
                  Clear filters
                </button>
              )}
            </div>

            {/* ── BULK ACTION BAR (§8) — only visible once ≥1 row is
                selected; owner-only, matching /api/assign-trainer's own
                gym_owner-only check. aria-live announces the count for
                keyboard/screen-reader users per §8 Accessibility. ── */}
            {isOwner && selectedIds.size > 0 && (
              <div
                role="status"
                aria-live="polite"
                className="px-4 md:px-6 py-3 flex flex-wrap items-center gap-3"
                style={{ borderBottom: `1px solid ${tokens.border}`, background: `${tokens.accent}0D` }}
              >
                <span className="text-sm font-medium" style={{ color: tokens.textPrimary }}>
                  {selectedIds.size} member{selectedIds.size === 1 ? '' : 's'} selected
                </span>
                <DropdownMenu
                  context="gym"
                  align="start"
                  trigger={
                    <span className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-block" style={{ background: tokens.accentGradient, color: '#000' }}>
                      {bulkReassigning ? 'Reassigning…' : 'Reassign trainer ⌄'}
                    </span>
                  }
                  items={[
                    { label: 'General (unassigned)', onSelect: () => bulkReassign(null) },
                    ...trainers.map(t => ({ label: t.name, onSelect: () => bulkReassign(t.id) })),
                  ]}
                />
                <button onClick={() => setSelectedIds(new Set())} className="text-xs font-medium underline underline-offset-2" style={{ color: tokens.textMuted }}>
                  Clear selection
                </button>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="p-6 md:p-8 flex flex-col items-center gap-3">
                {(() => {
                  const hasFilters = !!search || planStatusFilter !== 'all' || goalFilter !== 'all' || activeSegment !== 'none'
                  return (
                    <>
                      <EmptyState
                        context="gym"
                        icon={<span className="text-3xl">👥</span>}
                        title={hasFilters ? `No ${L.members.toLowerCase()} match` : `No ${L.members.toLowerCase()} yet`}
                        description={hasFilters ? 'Try a different search term or clear your filters.' : `Add your first ${L.members.toLowerCase().replace(/s$/, '')} to get started.`}
                      />
                      {hasFilters && (
                        <button
                          onClick={() => { setSearch(''); setPlanStatusFilter('all'); setGoalFilter('all'); setActiveSegment('none') }}
                          className="text-xs font-semibold underline underline-offset-2"
                          style={{ color: tokens.accent }}
                        >
                          Clear search &amp; filters
                        </button>
                      )}
                    </>
                  )
                })()}
              </div>
            ) : (
              <Table context="gym">
                <TableHead context="gym">
                  <TableRow context="gym">
                    {isOwner && (
                      <TableHeaderCell>
                        <Checkbox
                          aria-label={selectedIds.size === sorted.length ? 'Deselect all members' : 'Select all members'}
                          checked={sorted.length > 0 && selectedIds.size === sorted.length}
                          indeterminate={selectedIds.size > 0 && selectedIds.size < sorted.length}
                          onChange={() => {
                            setSelectedIds(prev =>
                              prev.size === sorted.length ? new Set() : new Set(sorted.map(m => m.id))
                            )
                          }}
                        />
                      </TableHeaderCell>
                    )}
                    {([
                      { key: 'name', label: 'Name' },
                      { key: null, label: 'Goal' },
                      { key: null, label: 'Experience' },
                      { key: 'joined', label: 'Joined' },
                      { key: 'score', label: 'BCA Score' },
                      { key: null, label: '' },
                    ] as const).map((col, i) => (
                      <TableHeaderCell key={i} aria-sort={col.key ? ariaSortFor(col.key) : undefined}>
                        {col.key ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key as string)}
                            className="flex items-center gap-1 font-semibold"
                          >
                            {col.label}
                            <span className="text-[10px] opacity-60">
                              {ariaSortFor(col.key) === 'ascending' ? '▲' : ariaSortFor(col.key) === 'descending' ? '▼' : ''}
                            </span>
                          </button>
                        ) : col.label}
                      </TableHeaderCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginated.map((member) => {
                    const score = member.inbody_reports?.[0]?.inbody_score
                    const hasPlan = member.plans?.length > 0
                    return (
                      <TableRow key={member.id} context="gym" className="hover:bg-white/[0.02]">
                        {isOwner && (
                          <TableCell>
                            <Checkbox
                              aria-label={`Select ${member.name}`}
                              checked={selectedIds.has(member.id)}
                              onChange={() => {
                                setSelectedIds(prev => {
                                  const next = new Set(prev)
                                  if (next.has(member.id)) next.delete(member.id); else next.add(member.id)
                                  return next
                                })
                              }}
                            />
                          </TableCell>
                        )}
                        <TableCell><div className="font-medium" style={{ color: tokens.textPrimary }}>{member.name}</div><div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>{member.email}</div></TableCell>
                        <TableCell className="text-sm" style={{ color: tokens.textSecondary }}>{member.primary_goal ? goalLabels[member.primary_goal] || member.primary_goal : '—'}</TableCell>
                        <TableCell className="text-sm" style={{ color: tokens.textSecondary }}>{member.training_experience ? expLabels[member.training_experience] || member.training_experience : '—'}</TableCell>
                        <TableCell className="text-sm" style={{ color: tokens.textMuted }}>{new Date(member.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</TableCell>
                        <TableCell>
                          {score ? <span className="font-mono font-bold text-sm" style={{ color: score >= 80 ? tokens.success : score >= 60 ? tokens.accent : tokens.danger }}>{score}</span> : <span className="text-sm" style={{ color: tokens.textMuted }}>—</span>}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu
                            context="gym"
                            align="end"
                            trigger={
                              <span className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 inline-block" style={{ background: hasPlan ? `${tokens.accent}1A` : tokens.surfaceSubtle, border: `1px solid ${hasPlan ? `${tokens.accent}4D` : tokens.border}`, color: hasPlan ? tokens.accent : tokens.textMuted }}>
                                {hasPlan ? 'View Plans ⌄' : 'No Plans ⌄'}
                              </span>
                            }
                            items={[
                              { label: hasPlan ? 'View plans' : 'Open member', onSelect: () => viewMember(member.id) },
                              ...(isOwner ? [{
                                label: confirmingId === member.id ? 'Confirm removal?' : 'Remove member',
                                tone: 'danger' as const,
                                disabled: removingId === member.id,
                                onSelect: () => {
                                  if (removingId === member.id) return
                                  if (confirmingId === member.id) deleteMember(member)
                                  else { setConfirmingId(member.id); setTimeout(() => setConfirmingId(c => (c === member.id ? null : c)), 4000) }
                                },
                              }] : []),
                            ]}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}

            {totalPages > 1 && (
              <div className="px-4 md:px-6 py-4 flex justify-center" style={{ borderTop: `1px solid ${tokens.border}` }}>
                <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} context="gym" />
              </div>
            )}
          </div>
        )}

        {/* ── INTELLIGENCE TAB ── */}
        {dashTab === 'intelligence' && <IntelligenceFeed onOpenMember={openMemberFromIntelligence} />}

        {/* ── AI QUEUE TAB ── */}
        {dashTab === 'ai_queue' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-syne font-bold text-lg" style={{ color: tokens.textPrimary }}>AI Plan Review</h2>
                <p className="text-sm" style={{ color: tokens.textMuted }}>AI-proposed plan adaptations awaiting your review</p>
              </div>
              <button onClick={fetchAIQueue} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>↻ Refresh</button>
            </div>

            {loadingAIQueue ? (
              <div className="flex items-center justify-center py-16"><LoadingSpinner size={32} /></div>
            ) : adaptationRequests.length === 0 ? (
              <div className="flex justify-center py-8">
                <EmptyState context="gym" icon={<span className="text-3xl">🤖</span>} title="All clear" description="No pending AI adaptations right now." />
              </div>
            ) : (
              adaptationRequests.map(req => (
                <div key={req.id} className="rounded-2xl p-5" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold" style={{ color: tokens.textPrimary }}>{req.profiles?.name || 'Unknown member'}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full font-mono" style={{ background: req.adaptation_level === 2 ? `${tokens.warning}26` : `${tokens.accent}1A`, color: req.adaptation_level === 2 ? tokens.warning : tokens.accent, border: `1px solid ${req.adaptation_level === 2 ? `${tokens.warning}4D` : `${tokens.accent}33`}` }}>
                          Level {req.adaptation_level}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: tokens.textMuted }}>{new Date(req.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => reviewAdaptation(req.id, 'reject')}
                        disabled={reviewingId === req.id}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                        style={{ background: `${tokens.danger}14`, border: `1px solid ${tokens.danger}4D`, color: tokens.danger }}
                      >Reject</button>
                      <button
                        onClick={() => reviewAdaptation(req.id, 'approve')}
                        disabled={reviewingId === req.id}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-black"
                        style={{ background: tokens.accentGradient }}
                      >
                        {reviewingId === req.id ? '…' : '✓ Approve & Apply'}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>
                    {req.proposal_text}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

      {/* ── QR MODAL ── */}
      <AnimatePresence>
        {showQRModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/85" style={{ backdropFilter: 'blur(4px)' }} onClick={closeQRModal}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} transition={MOTION_STANDARD} className="w-full max-w-xs rounded-2xl p-6 text-center bg-surface-elevated border border-border" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-syne font-bold text-white">QR Check-in</h2>
                <button onClick={closeQRModal} className="w-7 h-7 rounded-full flex items-center justify-center text-white/40 hover:text-white bg-border">✕</button>
              </div>
              {generatingQR || !qrDataUrl ? (
                <div className="w-full max-w-[280px] aspect-square mx-auto flex items-center justify-center rounded-xl bg-surface">
                  <LoadingSpinner size={40} />
                </div>
              ) : (
                <img src={qrDataUrl} alt="QR Check-in" className="w-full max-w-[280px] aspect-square mx-auto rounded-xl" />
              )}
              <div className="mt-4">
                <div className={`font-mono font-bold text-2xl mb-1 ${qrCountdown > 10 ? 'text-accent' : 'text-danger'}`}>{qrCountdown}s</div>
                <p className="text-white/30 text-xs">Auto-refreshes before expiry. Members scan with phone camera.</p>
              </div>
              <button
                onClick={generateQR}
                disabled={generatingQR}
                className="mt-4 w-full py-2.5 rounded-xl text-sm font-semibold border border-border text-fg/50"
              >
                ↻ Refresh now
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ADD MEMBER MODAL ── */}
      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80" style={{ backdropFilter: 'blur(4px)' }} onClick={() => setShowModal(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} transition={MOTION_STANDARD} className="w-full max-w-md rounded-2xl p-6 bg-surface-elevated border border-border" onClick={e => e.stopPropagation()}>
              {createdCreds ? (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Member created ✅</h2>
                  <p className="text-white/40 text-sm mb-6">Share these login details.</p>
                  <div className="space-y-3 mb-6">
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Email</div><div className="px-4 py-3 rounded-xl font-mono text-sm break-all bg-surface border border-border text-accent">{createdCreds.email}</div></div>
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Temporary Password</div><div className="px-4 py-3 rounded-xl font-mono text-sm bg-surface border border-border text-accent">{createdCreds.password}</div></div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => { navigator.clipboard.writeText(`Email: ${createdCreds.email}\nPassword: ${createdCreds.password}`); toast.success('Copied') }} className="flex-1 py-3 rounded-xl text-white/80 text-sm font-medium border border-border">Copy</button>
                    <button onClick={() => { setCreatedCreds(null); setShowModal(false) }} className="flex-[2] py-3 rounded-xl font-bold text-black text-sm" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Done</button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Add New Member</h2>
                  <p className="text-white/40 text-sm mb-6">We&apos;ll create their account and show you login details to share.</p>
                  <div className="space-y-4 mb-6">
                    <div>
                      <label htmlFor="new-member-name" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Full Name</label>
                      <Input id="new-member-name" context="gym" type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Alex Johnson" />
                    </div>
                    <div>
                      <label htmlFor="new-member-email" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email Address</label>
                      <Input id="new-member-email" context="gym" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="alex@example.com" />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setShowModal(false)} className="flex-1 py-3 rounded-xl text-white/60 text-sm font-medium border border-border">Cancel</button>
                    <button onClick={createMember} disabled={creating} className="flex-[2] py-3 rounded-xl font-bold text-black text-sm flex items-center justify-center gap-2" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
                      {creating ? <><LoadingSpinner size={16} /> Creating...</> : 'Create Member →'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ADD TRAINER MODAL ── */}
      <AnimatePresence>
        {showTrainerModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80" style={{ backdropFilter: 'blur(4px)' }} onClick={() => setShowTrainerModal(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} transition={MOTION_STANDARD} className="w-full max-w-md rounded-2xl p-6 bg-surface-elevated border border-border" onClick={e => e.stopPropagation()}>
              {trainerCreds ? (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Trainer created ✅</h2>
                  <p className="text-white/40 text-sm mb-6">Share these login details.</p>
                  <div className="space-y-3 mb-6">
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Email</div><div className="px-4 py-3 rounded-xl font-mono text-sm break-all bg-surface border border-border text-accent-light">{trainerCreds.email}</div></div>
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Temporary Password</div><div className="px-4 py-3 rounded-xl font-mono text-sm bg-surface border border-border text-accent-light">{trainerCreds.password}</div></div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => { navigator.clipboard.writeText(`Email: ${trainerCreds.email}\nPassword: ${trainerCreds.password}`); toast.success('Copied') }} className="flex-1 py-3 rounded-xl text-white/80 text-sm font-medium border border-border">Copy</button>
                    <button onClick={() => { setTrainerCreds(null); setShowTrainerModal(false) }} className="flex-[2] py-3 rounded-xl font-bold text-black text-sm" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Done</button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Add Trainer</h2>
                  <p className="text-white/40 text-sm mb-6">Trainers can view and edit member plans. They cannot add or remove members.</p>
                  <div className="space-y-4 mb-6">
                    <div>
                      <label htmlFor="new-trainer-name" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Full Name</label>
                      <Input id="new-trainer-name" context="gym" type="text" value={trainerName} onChange={e => setTrainerName(e.target.value)} placeholder="Sam Trainer" />
                    </div>
                    <div>
                      <label htmlFor="new-trainer-email" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email Address</label>
                      <Input id="new-trainer-email" context="gym" type="email" value={trainerEmail} onChange={e => setTrainerEmail(e.target.value)} placeholder="sam@gym.com" />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setShowTrainerModal(false)} className="flex-1 py-3 rounded-xl text-white/60 text-sm font-medium border border-border">Cancel</button>
                    <button onClick={createTrainer} disabled={creatingTrainer} className="flex-[2] py-3 rounded-xl font-bold text-black text-sm flex items-center justify-center gap-2" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
                      {creatingTrainer ? <><LoadingSpinner size={16} /> Creating...</> : 'Create Trainer →'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </GymShell>
  )
}
