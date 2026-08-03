'use client'

import { useState, useMemo } from 'react'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { SECONDARY_MEMBERS } from '../hero/TrainerIntelligenceHeroMock'

// Website Phase 7 — a genuinely working, keyboard-accessible search input
// (Part 23: interactive controls must work, not just decorate) filtering
// the same 3 established demo members used throughout the site. Mirrors
// the real product's case-insensitive name search
// (GymDashboardClient.tsx's `members.filter(m => m.name...includes(search))`)
// against local demo data only — never live production data (Part 20).
const ALL_NAMES = [memberStory.member.name, ...SECONDARY_MEMBERS.map(m => m.name)]

export default function MemberSearchMock() {
  const [query, setQuery] = useState('')
  const results = useMemo(
    () => ALL_NAMES.filter(name => name.toLowerCase().includes(query.trim().toLowerCase())),
    [query],
  )

  return (
    <div className="w-full h-full flex flex-col rounded-2xl p-5 bg-card border border-border">
      <div className="flex items-center justify-between mb-3">
        <span className="text-white/40 text-xs uppercase tracking-widest">Try it</span>
        <DemoMemberBadge />
      </div>

      <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3 bg-surface border border-border">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" className="text-fg/30"><circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.5" /><path d="M10 10L13 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search members..."
          aria-label="Search demo members"
          className="bg-transparent text-white text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent focus-visible:rounded placeholder:text-white/20 w-full"
        />
      </div>

      <div className="space-y-1.5 flex-1">
        {results.length === 0 ? (
          <p className="text-white/25 text-xs py-2">No members found.</p>
        ) : (
          results.map(name => (
            <div key={name} className="rounded-lg px-3 py-2 text-white/70 text-sm bg-surface border border-border">
              {name}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
