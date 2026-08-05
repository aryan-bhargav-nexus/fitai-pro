'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

// Internal-only developer tool. Never linked from any customer-facing nav —
// see app/admin/demo-generator/page.tsx for the access gate every API call
// below independently re-checks server-side.

type MemberCategory =
  | 'consistent' | 'weekend_only' | 'declining' | 'inactive' | 'new' | 'returning'
  | 'plateaued' | 'elite' | 'nutrition_failure' | 'rehab'

const CATEGORIES: { value: MemberCategory; label: string }[] = [
  { value: 'consistent', label: 'Consistent' },
  { value: 'weekend_only', label: 'Weekend only' },
  { value: 'declining', label: 'Declining attendance' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'new', label: 'New member' },
  { value: 'returning', label: 'Returning (gap then resumed)' },
  { value: 'plateaued', label: 'Plateaued' },
  { value: 'elite', label: 'Elite athlete' },
  { value: 'nutrition_failure', label: 'Nutrition adherence failure' },
  { value: 'rehab', label: 'Rehabilitation case' },
]

const PRESET_COUNTS = [10, 25, 50, 100, 250, 500]

interface Gym {
  id: string
  name: string
  type: string
  is_demo: boolean
  created_at: string
  profiles?: { name: string; email: string } | null
}

interface FailureRow { email: string; name: string; category: string; error: string }

const card: React.CSSProperties = { background: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border))', borderRadius: 12, padding: 20 }
const label: React.CSSProperties = { display: 'block', fontSize: 12, color: 'rgb(var(--color-fg) / 0.5)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }
const input: React.CSSProperties = { background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))', borderRadius: 8, color: 'rgb(var(--color-fg))', padding: '8px 10px', fontSize: 14, width: '100%' }
const btn: React.CSSProperties = { background: '#F5F5F7', color: '#0E0E10', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }
const btnSecondary: React.CSSProperties = { ...btn, background: 'rgb(var(--color-surface))', color: 'rgb(var(--color-fg))', border: '1px solid rgb(var(--color-border))' }
const btnDanger: React.CSSProperties = { ...btn, background: 'rgb(var(--color-danger))', color: '#fff' }
const btnDisabled: React.CSSProperties = { opacity: 0.5, cursor: 'not-allowed' }

function formatSeconds(s: number): string {
  if (!isFinite(s) || s < 0) return '—'
  const m = Math.floor(s / 60)
  const sec = Math.round(s % 60)
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`
}

export default function DemoGeneratorClient() {
  const [gyms, setGyms] = useState<Gym[]>([])
  const [loadingGyms, setLoadingGyms] = useState(true)
  const [selectedGymId, setSelectedGymId] = useState('')
  const [newGymName, setNewGymName] = useState('')
  const [creatingGym, setCreatingGym] = useState(false)

  const [memberCount, setMemberCount] = useState(50)
  const [historyDays, setHistoryDays] = useState<30 | 60 | 90>(30)
  const [useAI, setUseAI] = useState(false)
  const [scenarioMode, setScenarioMode] = useState<'random' | MemberCategory>('random')
  const [seedLabel, setSeedLabel] = useState('')

  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState({ completed: 0, total: 0, succeeded: 0, failed: 0 })
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [failures, setFailures] = useState<FailureRow[]>([])
  const cancelRef = useRef(false)

  const [rebuilding, setRebuilding] = useState(false)
  const [rebuildProgress, setRebuildProgress] = useState({ processed: 0, total: 0 })

  const [cleanupScope, setCleanupScope] = useState<'gym' | 'all'>('gym')
  const [cleaning, setCleaning] = useState(false)
  const [cleanupConfirm, setCleanupConfirm] = useState(false)
  const [cleanupProgress, setCleanupProgress] = useState({ processed: 0 })

  const [resetProfileId, setResetProfileId] = useState('')
  const [resetCategory, setResetCategory] = useState<MemberCategory>('consistent')
  const [resetting, setResetting] = useState(false)

  useEffect(() => {
    loadGyms()
    // Mount-only load — loadGyms is intentionally not in the dependency
    // array (it's redefined every render; adding it would re-fetch on every
    // state change instead of once on mount).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!generating || startedAt === null) return
    const t = setInterval(() => setElapsedMs(Date.now() - startedAt), 500)
    return () => clearInterval(t)
  }, [generating, startedAt])

  async function loadGyms() {
    setLoadingGyms(true)
    try {
      const res = await fetch('/api/admin/demo-generator/gyms')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not load gyms')
      setGyms(data.gyms || [])
      if (!selectedGymId && data.gyms?.[0]) setSelectedGymId(data.gyms[0].id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load gyms')
    } finally {
      setLoadingGyms(false)
    }
  }

  async function createGym() {
    if (!newGymName.trim()) return
    setCreatingGym(true)
    try {
      const res = await fetch('/api/admin/demo-generator/gyms', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newGymName.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not create gym')
      toast.success(`Created "${data.gym.name}"`)
      setNewGymName('')
      await loadGyms()
      setSelectedGymId(data.gym.id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create gym')
    } finally {
      setCreatingGym(false)
    }
  }

  async function runGeneration() {
    if (!selectedGymId) { toast.error('Select a target gym first'); return }
    setGenerating(true)
    cancelRef.current = false
    setFailures([])
    const total = memberCount
    setProgress({ completed: 0, total, succeeded: 0, failed: 0 })
    setStartedAt(Date.now())

    const seed = `${seedLabel || selectedGymId}:${historyDays}:${useAI ? 'ai' : 'fallback'}`
    const batchSize = useAI ? 5 : 20
    let completed = 0
    let succeeded = 0
    let failed = 0
    const newFailures: FailureRow[] = []

    while (completed < total) {
      if (cancelRef.current) break
      const count = Math.min(batchSize, total - completed)
      try {
        const res = await fetch('/api/admin/demo-generator/generate', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gymId: selectedGymId, seed, startIndex: completed, count, historyDays, useAI,
            scansPerMemberMax: 3, forceCategory: scenarioMode !== 'random' ? scenarioMode : undefined,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Batch failed')
        succeeded += data.succeeded
        failed += data.failed
        for (const r of data.results) {
          if (!r.ok) newFailures.push({ email: r.email, name: r.name, category: r.category, error: r.error })
        }
      } catch (err) {
        failed += count
        newFailures.push({ email: '(batch)', name: '(batch)', category: '—', error: err instanceof Error ? err.message : String(err) })
      }
      completed += count
      setProgress({ completed, total, succeeded, failed })
      setFailures([...newFailures])
    }

    setGenerating(false)
    if (cancelRef.current) toast('Generation cancelled — completed batches were kept', { icon: '⏹️' })
    else toast.success(`Generated ${succeeded} member(s)${failed ? `, ${failed} failed` : ''}`)
  }

  function cancelGeneration() {
    cancelRef.current = true
  }

  async function runRebuild() {
    if (!selectedGymId) { toast.error('Select a target gym first'); return }
    setRebuilding(true)
    let offset = 0
    let total = 0
    let processedTotal = 0
    try {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const res = await fetch('/api/admin/demo-generator/rebuild', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gymId: selectedGymId, offset }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Rebuild failed')
        total = data.total
        processedTotal += data.processed
        setRebuildProgress({ processed: processedTotal, total })
        offset = data.nextOffset
        if (data.done) break
      }
      toast.success(`Intelligence & scores rebuilt for ${processedTotal} member(s)`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rebuild failed')
    } finally {
      setRebuilding(false)
    }
  }

  async function runCleanup() {
    if (cleanupScope === 'gym' && !selectedGymId) { toast.error('Select a target gym first'); return }
    if (!cleanupConfirm) { setCleanupConfirm(true); return }
    setCleanupConfirm(false)
    setCleaning(true)
    let processedTotal = 0
    try {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const res = await fetch('/api/admin/demo-generator/cleanup', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope: cleanupScope, gymId: cleanupScope === 'gym' ? selectedGymId : undefined }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Cleanup failed')
        processedTotal += data.processed
        setCleanupProgress({ processed: processedTotal })
        if (data.done) break
      }
      toast.success(`Removed ${processedTotal} demo member(s)`)
      await loadGyms()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cleanup failed')
    } finally {
      setCleaning(false)
    }
  }

  async function runResetMember() {
    if (!resetProfileId.trim()) return
    setResetting(true)
    try {
      const res = await fetch('/api/admin/demo-generator/reset-member', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: resetProfileId.trim(), category: resetCategory, historyDays, useAI }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Reset failed')
      toast.success('Member history reset and regenerated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reset failed')
    } finally {
      setResetting(false)
    }
  }

  const pct = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0
  const estRemainingMs = progress.completed > 0 ? (elapsedMs / progress.completed) * (progress.total - progress.completed) : NaN

  return (
    <div style={{ minHeight: '100vh', background: 'rgb(var(--color-background))', color: 'rgb(var(--color-fg))', padding: '32px 20px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Developer Demo Gym Generator</h1>
          <p style={{ color: 'rgb(var(--color-fg) / 0.5)', fontSize: 13, marginTop: 6 }}>
            Internal-only. Populates a gym with realistic synthetic members by driving the real Vytal pipelines
            (BCA, plan generation, signals, Vytal Score). Never reachable from customer navigation.
          </p>
        </div>

        {/* ---- Target gym ---- */}
        <section style={card}>
          <h2 style={{ fontSize: 15, margin: '0 0 14px' }}>1. Target gym</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end' }}>
            <div>
              <span style={label}>Gym</span>
              <select style={input} value={selectedGymId} onChange={e => setSelectedGymId(e.target.value)} disabled={loadingGyms}>
                {gyms.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.is_demo ? 'Demo · ' : ''}{g.name} ({g.type})
                  </option>
                ))}
              </select>
            </div>
            <button style={btnSecondary} onClick={loadGyms} disabled={loadingGyms}>Refresh</button>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input style={input} placeholder="New demo gym name…" value={newGymName} onChange={e => setNewGymName(e.target.value)} />
            <button style={{ ...btn, whiteSpace: 'nowrap' }} onClick={createGym} disabled={creatingGym || !newGymName.trim()}>
              {creatingGym ? 'Creating…' : 'Create demo gym'}
            </button>
          </div>
        </section>

        {/* ---- Population ---- */}
        <section style={card}>
          <h2 style={{ fontSize: 15, margin: '0 0 14px' }}>2. Population</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div>
              <span style={label}>Members to generate</span>
              <input style={input} type="number" min={1} max={500} value={memberCount} onChange={e => setMemberCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} />
            </div>
            <div>
              <span style={label}>History window</span>
              <select style={input} value={historyDays} onChange={e => setHistoryDays(Number(e.target.value) as 30 | 60 | 90)}>
                <option value={30}>30 days</option>
                <option value={60}>60 days</option>
                <option value={90}>90 days</option>
              </select>
            </div>
            <div>
              <span style={label}>Scenario</span>
              <select style={input} value={scenarioMode} onChange={e => setScenarioMode(e.target.value as 'random' | MemberCategory)}>
                <option value="random">Realistic random mix</option>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label} (all)</option>)}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {PRESET_COUNTS.map(n => (
              <button key={n} style={btnSecondary} onClick={() => setMemberCount(n)}>{n}</button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <input type="checkbox" id="useAI" checked={useAI} onChange={e => setUseAI(e.target.checked)} />
            <label htmlFor="useAI" style={{ fontSize: 13 }}>
              Generate real AI plans (Gemini) — slower and costs real API usage. Off = catalog-based fallback plans (still real exercises, no invented names).
            </label>
          </div>

          <div style={{ marginTop: 10 }}>
            <span style={label}>Seed label (optional — same label + settings reproduces the same population)</span>
            <input style={input} value={seedLabel} onChange={e => setSeedLabel(e.target.value)} placeholder="e.g. sales-demo-2026-07-30" />
          </div>

          <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
            {!generating ? (
              <button style={btn} onClick={runGeneration} disabled={!selectedGymId}>Generate {memberCount} member(s)</button>
            ) : (
              <button style={btnDanger} onClick={cancelGeneration}>Cancel</button>
            )}
          </div>

          {(generating || progress.total > 0) && (
            <div style={{ marginTop: 16 }}>
              <div style={{ height: 8, background: 'rgb(var(--color-surface-elevated))', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct}%`, background: 'rgb(var(--color-accent))', transition: 'width 0.3s' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'rgb(var(--color-fg) / 0.6)', marginTop: 6 }}>
                <span>{progress.completed}/{progress.total} · {progress.succeeded} succeeded · {progress.failed} failed</span>
                <span>Elapsed {formatSeconds(elapsedMs / 1000)} · Est. remaining {generating ? formatSeconds(estRemainingMs / 1000) : '—'}</span>
              </div>
            </div>
          )}

          {failures.length > 0 && (
            <div style={{ marginTop: 14, maxHeight: 200, overflowY: 'auto', border: '1px solid rgb(var(--color-danger) / 0.3)', borderRadius: 8, padding: 10, background: 'rgb(var(--color-danger) / 0.1)' }}>
              <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 6, fontWeight: 600 }}>{failures.length} failure(s) — generation continued past these:</div>
              {failures.map((f, i) => (
                <div key={i} style={{ fontSize: 12, color: 'rgb(var(--color-fg) / 0.7)', marginBottom: 4 }}>
                  <strong>{f.name}</strong> ({f.email}) — {f.error}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ---- Intelligence / scores ---- */}
        <section style={card}>
          <h2 style={{ fontSize: 15, margin: '0 0 14px' }}>3. Intelligence &amp; scores</h2>
          <p style={{ fontSize: 12, color: 'rgb(var(--color-fg) / 0.5)', marginBottom: 12 }}>
            Re-runs the real signal/memory/score pipeline for every demo member in the selected gym — useful after
            manually editing generated data, or if a batch was cancelled partway through.
          </p>
          <button style={btnSecondary} onClick={runRebuild} disabled={rebuilding || !selectedGymId}>
            {rebuilding ? `Rebuilding… ${rebuildProgress.processed}/${rebuildProgress.total}` : 'Regenerate intelligence & recalculate scores'}
          </button>
        </section>

        {/* ---- Reset member ---- */}
        <section style={card}>
          <h2 style={{ fontSize: 15, margin: '0 0 14px' }}>4. Reset a single member</h2>
          <p style={{ fontSize: 12, color: 'rgb(var(--color-fg) / 0.5)', marginBottom: 12 }}>
            Wipes one demo member's BCA/plan/attendance/check-in/workout history and regenerates it under a chosen
            category, keeping their name/demographics/goal as-is. Only works on members this tool created.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: 10 }}>
            <input style={input} placeholder="Member profile ID" value={resetProfileId} onChange={e => setResetProfileId(e.target.value)} />
            <select style={input} value={resetCategory} onChange={e => setResetCategory(e.target.value as MemberCategory)}>
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <button style={btnSecondary} onClick={runResetMember} disabled={resetting || !resetProfileId.trim()}>
              {resetting ? 'Resetting…' : 'Reset'}
            </button>
          </div>
        </section>

        {/* ---- Cleanup ---- */}
        <section style={{ ...card, borderColor: 'rgb(var(--color-danger) / 0.3)' }}>
          <h2 style={{ fontSize: 15, margin: '0 0 14px', color: '#fca5a5' }}>5. Delete demo data</h2>
          <p style={{ fontSize: 12, color: 'rgb(var(--color-fg) / 0.5)', marginBottom: 12 }}>
            Deletes ONLY profiles this tool tagged is_demo = true (and their cascaded history) — never a genuine
            customer account. An emptied demo gym this tool created is removed too; a real gym is never deleted.
          </p>
          <div style={{ display: 'flex', gap: 16, marginBottom: 12, fontSize: 13 }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="radio" checked={cleanupScope === 'gym'} onChange={() => { setCleanupScope('gym'); setCleanupConfirm(false) }} />
              Selected gym only
            </label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="radio" checked={cleanupScope === 'all'} onChange={() => { setCleanupScope('all'); setCleanupConfirm(false) }} />
              All demo data everywhere
            </label>
          </div>
          <button
            style={cleaning ? { ...btnDanger, ...btnDisabled } : btnDanger}
            onClick={runCleanup}
            disabled={cleaning}
          >
            {cleaning
              ? `Deleting… ${cleanupProgress.processed} removed`
              : cleanupConfirm
                ? 'Click again to confirm deletion'
                : cleanupScope === 'gym' ? 'Delete demo data in this gym' : 'Delete ALL demo data'}
          </button>
        </section>
      </div>
    </div>
  )
}
