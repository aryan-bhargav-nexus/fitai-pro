'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect } from '@/lib/analytics/client'
import { resolveBrandTokens } from '@/lib/design/theme'
import { getLabels } from '@/lib/audience-labels'
import { Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell } from '@/components/ui/Table'
import EmptyState from '@/components/ui/EmptyState'
import DropdownMenu from '@/components/ui/DropdownMenu'
import Checkbox from '@/components/ui/Checkbox'
import Pagination from '@/components/ui/Pagination'
import QuickActionModals from '@/components/gym/QuickActionModals'
import GymShell from '@/components/gym/GymShell'
import { useSortableColumns } from '@/lib/hooks/useSortableColumns'
import { Users } from 'lucide-react'
import type { Profile } from '@/types'

interface MemberRow {
  id: string
  name: string
  email: string
  primary_goal: string | null
  training_experience: string | null
  created_at: string
  inbody_reports: Array<{ inbody_score: number | null; body_fat_percentage: number | null }>
  plans: Array<{ id: string }>
}

interface Props {
  ownerProfile: Pick<Profile, 'role' | 'gym_id' | 'name'>
  gymName: string
  audience?: string
  initialMembers: MemberRow[]
  trainers: { id: string; name: string }[]
}

const goalLabels: Record<string, string> = {
  fat_loss: 'Fat Loss',
  muscle_gain: 'Muscle Gain',
  strength: 'Strength',
  fitness: 'Fitness',
}
const expLabels: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

// Hoisted rather than recreated per render — useSortableColumns puts this
// object in a useMemo dependency array, so a fresh identity every render
// (from declaring this inline in the component body) silently defeated that
// memo: the full sort ran on every render, list up to MAX_GYM_MEMBER_LIST_ROWS.
const memberSortAccessors = {
  name: (m: MemberRow) => m.name?.toLowerCase() ?? '',
  joined: (m: MemberRow) => m.created_at,
  score: (m: MemberRow) => m.inbody_reports?.[0]?.inbody_score ?? null,
}

// Vytal V2 Milestone 3A — the Members page, promoted from a client-state
// tab (duplicating the sidebar's own nav) to its own real route. Same
// roster table, search, segments, filters, bulk reassignment, and
// pagination as before — only the shell (a real page instead of a
// dashTab==='members' branch) changed.
export default function MembersPageClient({ ownerProfile, gymName, audience = 'gym', initialMembers, trainers }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const L = getLabels(audience)
  const isOwner = ownerProfile.role === 'gym_owner'
  const tokens = resolveBrandTokens('gym')

  const [members, setMembers] = useState(initialMembers)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [planStatusFilter, setPlanStatusFilter] = useState<'all' | 'has_plan' | 'no_plan'>('all')
  const [goalFilter, setGoalFilter] = useState<string>('all')
  const [activeSegment, setActiveSegment] = useState<'none' | 'needs_attention' | 'no_plan' | 'new_this_month'>('none')
  const [needsAttentionIds, setNeedsAttentionIds] = useState<Set<string> | null>(null)
  const [loadingSegment, setLoadingSegment] = useState(false)
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 20

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkReassigning, setBulkReassigning] = useState(false)

  const filtered = useMemo(() => {
    const now0 = new Date()
    return members.filter(m => {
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
  }, [members, search, planStatusFilter, goalFilter, activeSegment, needsAttentionIds])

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
        else toast.error("Couldn't load members needing attention. Please try again.")
      } catch { toast.error("Couldn't load members needing attention. Please try again.") }
      finally { setLoadingSegment(false) }
    }
  }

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

  const viewMember = (memberId: string) => router.push(`/gym-dashboard/members/${memberId}`)

  const signOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  return (
    <GymShell gymName={gymName} roleLabel={isOwner ? L.ownerRole : 'Trainer'} userName={ownerProfile.name || gymName} onSignOut={signOut}>
      <div className="mb-6 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>{L.members}</h1>
          <p style={{ color: tokens.textMuted }}>{members.length} total</p>
        </div>
        <QuickActionModals gymId={ownerProfile.gym_id} isOwner={isOwner} addMemberLabel={L.addMember} />
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        <div className="p-4 md:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <div className="flex items-center gap-2 w-full sm:w-auto min-w-0 px-3 py-2 rounded-xl" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0"><circle cx="6" cy="6" r="5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" /><path d="M10 10L13 13" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" /></svg>
            <input type="text" placeholder={`Search ${L.members.toLowerCase()}...`} value={search} onChange={e => setSearch(e.target.value)} className="bg-transparent text-white text-sm outline-none placeholder:text-white/20 w-full sm:w-56 min-w-0" />
          </div>
        </div>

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
              style={activeSegment === s.id ? { background: tokens.accentGradient, color: '#fff' } : { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}
            >
              {s.label}
            </button>
          ))}
        </div>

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
              style={planStatusFilter === f.id ? { background: tokens.accentGradient, color: '#fff' } : { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}
            >
              {f.label}
            </button>
          ))}
          <span className="text-[11px] uppercase tracking-wider font-semibold ml-3 mr-1" style={{ color: tokens.textMuted }}>Goal</span>
          <select value={goalFilter} onChange={e => setGoalFilter(e.target.value)} className="px-3 py-1.5 rounded-full text-xs font-semibold outline-none" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}>
            <option value="all">All goals</option>
            {Object.entries(goalLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          {(planStatusFilter !== 'all' || goalFilter !== 'all') && (
            <button onClick={() => { setPlanStatusFilter('all'); setGoalFilter('all'); setActiveSegment('none') }} className="text-xs font-medium ml-1 underline underline-offset-2" style={{ color: tokens.textMuted }}>
              Clear filters
            </button>
          )}
        </div>

        {isOwner && selectedIds.size > 0 && (
          <div role="status" aria-live="polite" className="px-4 md:px-6 py-3 flex flex-wrap items-center gap-3" style={{ borderBottom: `1px solid ${tokens.border}`, background: `${tokens.accent}0D` }}>
            <span className="text-sm font-medium" style={{ color: tokens.textPrimary }}>{selectedIds.size} member{selectedIds.size === 1 ? '' : 's'} selected</span>
            <DropdownMenu
              context="gym"
              align="start"
              trigger={<span className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-block" style={{ background: '#F5F5F7', color: '#0E0E10' }}>{bulkReassigning ? 'Reassigning…' : 'Reassign trainer ⌄'}</span>}
              items={[{ label: 'General (unassigned)', onSelect: () => bulkReassign(null) }, ...trainers.map(t => ({ label: t.name, onSelect: () => bulkReassign(t.id) }))]}
            />
            <button onClick={() => setSelectedIds(new Set())} className="text-xs font-medium underline underline-offset-2" style={{ color: tokens.textMuted }}>Clear selection</button>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="p-6 md:p-8 flex flex-col items-center gap-3">
            {(() => {
              const hasFilters = !!search || planStatusFilter !== 'all' || goalFilter !== 'all' || activeSegment !== 'none'
              return (
                <>
                  <EmptyState context="gym" icon={<Users size={32} />} title={hasFilters ? `No ${L.members.toLowerCase()} match` : `No ${L.members.toLowerCase()} yet`} description={hasFilters ? 'Try a different search term or clear your filters.' : `Add your first ${L.members.toLowerCase().replace(/s$/, '')} to get started.`} />
                  {hasFilters && (
                    <button onClick={() => { setSearch(''); setPlanStatusFilter('all'); setGoalFilter('all'); setActiveSegment('none') }} className="text-xs font-semibold underline underline-offset-2" style={{ color: tokens.accent }}>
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
                      onChange={() => setSelectedIds(prev => (prev.size === sorted.length ? new Set() : new Set(sorted.map(m => m.id))))}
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
                      <button type="button" onClick={() => toggleSort(col.key as string)} className="flex items-center gap-1 font-semibold">
                        {col.label}
                        <span className="text-[10px] opacity-60">{ariaSortFor(col.key) === 'ascending' ? '▲' : ariaSortFor(col.key) === 'descending' ? '▼' : ''}</span>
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
                          onChange={() => setSelectedIds(prev => { const next = new Set(prev); if (next.has(member.id)) next.delete(member.id); else next.add(member.id); return next })}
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
                        trigger={<span className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 inline-block" style={{ background: hasPlan ? `${tokens.accent}1A` : tokens.surfaceSubtle, border: `1px solid ${hasPlan ? `${tokens.accent}4D` : tokens.border}`, color: hasPlan ? tokens.accent : tokens.textMuted }}>{hasPlan ? 'View Plans ⌄' : 'No Plans ⌄'}</span>}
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
    </GymShell>
  )
}
