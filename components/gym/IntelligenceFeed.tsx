'use client'

import { useEffect, useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import type { IntelligenceFeedItem, IntelligenceFeedResult, WorkflowStatus } from '@/lib/intelligence/types'
import { SIGNAL_TYPE_LABELS, type PriorityLevel } from '@/lib/intelligence/config'

export const PRIORITY_STYLE: Record<PriorityLevel, { label: string; bg: string; border: string; color: string }> = {
  urgent: { label: 'URGENT', bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.4)', color: '#f87171' },
  high: { label: 'HIGH', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)', color: '#f59e0b' },
  medium: { label: 'MEDIUM', bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.3)', color: '#3B82F6' },
  low: { label: 'LOW', bg: 'rgba(255,255,255,0.05)', border: '#1a1a1a', color: 'rgba(255,255,255,0.5)' },
  positive: { label: 'POSITIVE', bg: 'rgba(74,222,128,0.1)', border: 'rgba(74,222,128,0.3)', color: '#4ade80' },
}

const WORKFLOW_LABEL: Record<WorkflowStatus, string> = {
  unreviewed: 'Unreviewed',
  acknowledged: 'Acknowledged',
  actioned: 'Actioned',
  dismissed: 'Dismissed',
}

const FILTER_PILLS: { id: PriorityLevel | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
  { id: 'positive', label: 'Positive' },
]

export default function IntelligenceFeed({ onOpenMember }: { onOpenMember?: (item: IntelligenceFeedItem) => void } = {}) {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feed, setFeed] = useState<IntelligenceFeedResult | null>(null)
  const [filter, setFilter] = useState<PriorityLevel | 'all'>('all')
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [actingKey, setActingKey] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const params = new URLSearchParams()
      if (filter !== 'all' && filter !== 'positive') params.set('priority', filter)
      if (search.trim()) params.set('search', search.trim())
      const res = await fetch(`/api/intelligence/feed?${params.toString()}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load intelligence feed')
      setFeed(data as IntelligenceFeedResult)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load intelligence feed')
    } finally {
      setLoading(false)
    }
  }, [filter, search]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load() }, [load])

  const act = async (item: IntelligenceFeedItem, action: 'acknowledged' | 'actioned' | 'dismissed') => {
    if (!item.workflowSignalId) return
    const key = `${item.workflowSignalId}:${action}`
    setActingKey(key)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const note = notes[item.memberId]
      const res = await fetch('/api/intelligence/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ signalId: item.workflowSignalId, action, ...(note ? { note } : {}) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update')
      toast.success(action === 'acknowledged' ? 'Acknowledged' : action === 'actioned' ? 'Marked actioned' : 'Dismissed')
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update')
    } finally {
      setActingKey(null)
    }
  }

  const attention = feed?.attention ?? []
  const positive = feed?.positive ?? []
  const showAttention = filter !== 'positive'
  const showPositive = filter === 'all' || filter === 'positive'

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-syne font-bold text-white text-lg">Vytal Intelligence</h2>
        <p className="text-white/40 text-sm">Members who may need your attention.</p>
      </div>

      {feed && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Needs Attention', value: feed.summary.needsAttention, icon: '🎯' },
            { label: 'High Priority', value: feed.summary.highPriority, icon: '🔥' },
            { label: 'Unreviewed', value: feed.summary.unreviewed, icon: '👁️' },
            { label: 'Positive Progress', value: feed.summary.positiveProgress, icon: '🌱' },
          ].map((s, i) => (
            <div key={i} className="rounded-2xl p-4" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
              <div className="text-lg mb-1">{s.icon}</div>
              <div className="font-mono font-black text-xl" style={{ color: '#3B82F6' }}>{s.value}</div>
              <div className="text-white/40 text-xs mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-2xl overflow-x-auto max-w-full" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
          {FILTER_PILLS.map(p => (
            <button
              key={p.id}
              onClick={() => setFilter(p.id)}
              className="px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200"
              style={{
                background: filter === p.id ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : 'transparent',
                color: filter === p.id ? '#000' : 'rgba(255,255,255,0.5)',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl w-full sm:w-auto" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="6" cy="6" r="5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" /><path d="M10 10L13 13" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" /></svg>
          <input type="text" placeholder="Search members..." value={search} onChange={e => setSearch(e.target.value)} className="bg-transparent text-white text-sm outline-none placeholder:text-white/20 w-full sm:w-40" />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><LoadingSpinner size={32} /></div>
      ) : error ? (
        <div className="rounded-2xl py-12 text-center" style={{ background: '#111', border: '1px solid rgba(248,113,113,0.3)' }}>
          <p className="text-[#f87171] mb-3">{error}</p>
          <button onClick={load} className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.6)' }}>↻ Retry</button>
        </div>
      ) : (
        <>
          {showAttention && (
            attention.length === 0 ? (
              <div className="rounded-2xl py-16 text-center" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                <div className="text-4xl mb-3">✅</div>
                <p className="text-white/30">
                  {filter !== 'all'
                    ? 'No intelligence items match these filters.'
                    : 'No members currently require attention based on Vytal’s active signals.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {attention.map(item => (
                  <IntelligenceCard
                    key={item.memberId}
                    item={item}
                    expanded={expandedId === item.memberId}
                    onToggle={() => setExpandedId(expandedId === item.memberId ? null : item.memberId)}
                    note={notes[item.memberId] ?? ''}
                    onNoteChange={v => setNotes(prev => ({ ...prev, [item.memberId]: v }))}
                    onAct={action => act(item, action)}
                    actingKey={actingKey}
                    onOpenMember={onOpenMember}
                  />
                ))}
              </div>
            )
          )}

          {showPositive && (
            <div>
              <h3 className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-3 mt-2">Positive Progress</h3>
              {positive.length === 0 ? (
                <p className="text-white/20 text-sm py-4">No positive consistency signals detected yet.</p>
              ) : (
                <div className="space-y-3">
                  {positive.map(item => (
                    <IntelligenceCard
                      key={item.memberId}
                      item={item}
                      expanded={expandedId === item.memberId}
                      onToggle={() => setExpandedId(expandedId === item.memberId ? null : item.memberId)}
                      note={notes[item.memberId] ?? ''}
                      onNoteChange={v => setNotes(prev => ({ ...prev, [item.memberId]: v }))}
                      onAct={action => act(item, action)}
                      actingKey={actingKey}
                      onOpenMember={onOpenMember}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function IntelligenceCard({
  item, expanded, onToggle, note, onNoteChange, onAct, actingKey, onOpenMember,
}: {
  item: IntelligenceFeedItem
  expanded: boolean
  onToggle: () => void
  note: string
  onNoteChange: (v: string) => void
  onAct: (action: 'acknowledged' | 'actioned' | 'dismissed') => void
  actingKey: string | null
  onOpenMember?: (item: IntelligenceFeedItem) => void
}) {
  const style = PRIORITY_STYLE[item.priorityLevel]
  const isBusy = (action: string) => actingKey === `${item.workflowSignalId}:${action}`

  return (
    <div className="rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center flex-wrap gap-2 mb-1.5">
            {onOpenMember ? (
              <button
                onClick={() => onOpenMember(item)}
                className="font-semibold text-white hover:text-[#3B82F6] underline decoration-white/20 underline-offset-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#3B82F6] rounded"
              >
                {item.memberName}
              </button>
            ) : (
              <span className="font-semibold text-white">{item.memberName}</span>
            )}
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider" style={{ background: style.bg, border: `1px solid ${style.border}`, color: style.color }}>
              {style.label}
            </span>
            {item.priorityLevel !== 'positive' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono" style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' }}>
                {WORKFLOW_LABEL[item.workflowStatus]}
              </span>
            )}
          </div>
          <div className="text-white/80 text-sm font-medium mb-0.5">{item.primaryReason}</div>
          <p className="text-white/40 text-xs leading-relaxed">{item.primaryEvidence}</p>
        </div>
      </div>

      {item.secondarySignals.length > 0 && (
        <div className="mb-3">
          <span className="text-white/25 text-[10px] uppercase tracking-wider">Also detected: </span>
          <span className="text-white/50 text-xs">{item.secondarySignals.map(s => SIGNAL_TYPE_LABELS[s.signalType] ?? s.signalType).join(', ')}</span>
        </div>
      )}

      <div className="rounded-xl p-3 mb-3 text-xs" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
        <span className="text-white/25 uppercase tracking-wider font-semibold mr-2">Recommended</span>
        <span className="text-white/70">{item.recommendedActions[0]?.text}</span>
      </div>

      {expanded && (
        <div className="rounded-xl p-4 mb-3 space-y-3" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
          {item.secondarySignals.length > 0 && (
            <div>
              <div className="text-white/30 text-[10px] uppercase tracking-wider mb-1.5">Also detected</div>
              <div className="space-y-1">
                {item.secondarySignals.map((s, i) => (
                  <p key={i} className="text-white/50 text-xs">• {s.evidence}</p>
                ))}
              </div>
            </div>
          )}
          {item.recommendedActions.length > 1 && (
            <div>
              <div className="text-white/30 text-[10px] uppercase tracking-wider mb-1.5">Also consider</div>
              <div className="space-y-1">
                {item.recommendedActions.slice(1).map((a, i) => (
                  <p key={i} className="text-white/50 text-xs">• {a.text}</p>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/30">
            <span>First detected: {new Date(item.firstDetectedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
            <span>Last changed: {new Date(item.lastChangedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
            {item.actedBy && item.actedAt && (
              <span>Last reviewed: {new Date(item.actedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
            )}
          </div>
          {item.priorityLevel !== 'positive' && (
            <div>
              <div className="text-white/30 text-[10px] uppercase tracking-wider mb-1.5">Note (optional)</div>
              <textarea
                value={note}
                onChange={e => onNoteChange(e.target.value)}
                placeholder="e.g. Spoke with member about recovery — adjusting training load this week."
                rows={2}
                maxLength={500}
                className="w-full text-xs rounded-lg p-2.5 resize-none"
                style={{ background: '#111', border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.8)', outline: 'none' }}
              />
              {item.note && <p className="text-white/25 text-[11px] italic mt-1">Previous note: &ldquo;{item.note}&rdquo;</p>}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {item.priorityLevel !== 'positive' && (
          <>
            {item.workflowStatus !== 'acknowledged' && item.workflowStatus !== 'actioned' && (
              <button onClick={() => onAct('acknowledged')} disabled={isBusy('acknowledged')} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.25)', color: '#3B82F6' }}>
                {isBusy('acknowledged') ? '…' : 'Acknowledge'}
              </button>
            )}
            {item.workflowStatus !== 'actioned' && (
              <button onClick={() => onAct('actioned')} disabled={isBusy('actioned')} className="px-3 py-1.5 rounded-xl text-xs font-bold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
                {isBusy('actioned') ? '…' : 'Mark Actioned'}
              </button>
            )}
            {item.workflowStatus !== 'dismissed' && (
              <button onClick={() => onAct('dismissed')} disabled={isBusy('dismissed')} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.4)' }}>
                {isBusy('dismissed') ? '…' : 'Dismiss'}
              </button>
            )}
          </>
        )}
        <button onClick={onToggle} className="px-3 py-1.5 rounded-xl text-xs font-semibold ml-auto" style={{ border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.4)' }}>
          {expanded ? 'Hide Details' : 'View Details'}
        </button>
      </div>
    </div>
  )
}
