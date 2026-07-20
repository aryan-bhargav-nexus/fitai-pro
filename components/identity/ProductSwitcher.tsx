'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { ContextLabel } from '@/lib/identity/multiProduct'

interface ProductSwitcherProps {
  options: ContextLabel[]
  currentProfileId: string
  accent?: string
}

// Vytal — Phase 6.6 Part 8. Appears only when there's something to switch
// between (2+ contexts) — a single-context person never sees this,
// matching the brief's "should not be burdened with unnecessary
// complexity." Renders nothing for a single-context caller so it's always
// safe to mount unconditionally.
export default function ProductSwitcher({ options, currentProfileId, accent = '#3B82F6' }: ProductSwitcherProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState(false)

  if (options.length < 2) return null

  const current = options.find(o => o.profileId === currentProfileId)

  const switchTo = async (opt: ContextLabel) => {
    if (opt.profileId === currentProfileId) { setOpen(false); return }
    setSwitching(true)
    try {
      await fetch('/api/set-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: opt.profileId }),
      })
    } catch { /* non-fatal */ }
    router.push(opt.route)
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.8)' }}
      >
        <span className="truncate">
          <span className="text-white/40 text-[10px] uppercase tracking-widest block">My Vytal</span>
          {current?.label || 'Switch'}
        </span>
        <span className="text-white/30 text-xs shrink-0">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div
          className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-30"
          style={{ background: '#111827', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          {options.map(opt => (
            <button
              key={opt.profileId}
              type="button"
              onClick={() => switchTo(opt)}
              disabled={switching}
              className="w-full text-left px-3.5 py-3 flex items-center justify-between gap-2 transition-colors disabled:opacity-50"
              style={{
                background: opt.profileId === currentProfileId ? 'rgba(255,255,255,0.04)' : 'transparent',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <span>
                <span className="block text-sm text-white/85">{opt.label}</span>
                <span className="block text-xs text-white/40">{opt.sublabel}</span>
              </span>
              {opt.profileId === currentProfileId && <span style={{ color: accent }}>●</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
