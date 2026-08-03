'use client'

import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 7 — a controlled illustration of the real self-service
// export (app/api/member/export/route.ts: an instant, rate-limited JSON
// download of the caller's own data, resolved server-side from their own
// session — never a client-supplied member id). The "Download" affordance
// is a decorative, non-interactive `<span>` (matching the established
// workflow-chip pattern used everywhere else on the site) rather than a
// real button, since clicking it here could not truthfully do anything —
// per Part 23's "decorative controls must not misleadingly appear
// functional."
export default function DataExportMock() {
  const { member } = memberStory
  const filename = `vytal-my-data-${new Date().toISOString().slice(0, 10)}.json`

  return (
    <div className="w-full h-full flex flex-col justify-center rounded-2xl p-5 bg-card border border-border">
      <div className="flex items-center justify-between mb-4">
        <span className="text-white/40 text-xs uppercase tracking-widest">{member.name}&rsquo;s data</span>
        <DemoMemberBadge />
      </div>

      <div className="rounded-xl p-3.5 mb-3 bg-surface border border-border">
        <div className="flex items-center gap-2.5">
          <span className="text-lg" aria-hidden="true">📄</span>
          <div className="min-w-0">
            <div className="text-white text-xs font-mono truncate">{filename}</div>
            <div className="text-white/30 text-[10px] mt-0.5">Ready to download</div>
          </div>
        </div>
      </div>

      <span className="self-start px-3.5 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/8 border border-accent/25 text-accent">
        Download my data
      </span>
    </div>
  )
}
