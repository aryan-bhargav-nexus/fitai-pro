import Card from '@/components/ui/Card'
import { resolveTokens } from '@/lib/design/memberTokens'
import type { WorkoutVisualContext } from '@/components/workout/palette'

interface AttendanceHeatmapProps {
  attendanceCount: number
  recentDates: string[]
  context?: WorkoutVisualContext
}

// Phase 4B — moved from the old flat Home tab onto Progress (Part 15/2:
// attendance is a progress signal, not a "what do I do today" hero item).
// Same 30-day grid, same data shape, unchanged logic. `context` added in
// Phase 2 continuation so this is reusable if Individual ever tracks
// check-ins the same way — defaults to 'gym', the only current call site.
export default function AttendanceHeatmap({ attendanceCount, recentDates, context = 'gym' }: AttendanceHeatmapProps) {
  const tokens = resolveTokens(context)
  return (
    <Card context={context}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-white/50 text-sm font-medium">This month</span>
        <span className="font-mono font-bold text-lg" style={{ color: tokens.textPrimary }}>{attendanceCount} check-ins</span>
      </div>
      <div className="flex gap-1 flex-wrap">
        {Array.from({ length: 30 }, (_, i) => {
          const d = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10)
          const checked = recentDates.includes(d)
          return <div key={i} title={d} className="w-5 h-5 rounded-md" style={{ background: checked ? tokens.accent : tokens.border, flexShrink: 0 }} />
        })}
      </div>
      <p className="text-white/20 text-xs mt-2">Last 30 days attendance</p>
    </Card>
  )
}
