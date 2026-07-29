import Link from 'next/link'
import Card from '@/components/ui/Card'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

interface NutritionSnapshotCardProps {
  context: ThemeContext
  href: string
  calories?: number | null
  proteinG?: number | null
  carbsG?: number | null
  fatsG?: number | null
  hasPlan: boolean
}

// Phase 4B Part 3 — a compact Home nutrition snapshot, deliberately not the
// full meal-by-meal plan (Part 13: "do not dump the entire plan onto
// Home"). Shared between Gym and Individual — the caller extracts the right
// number from whichever plan shape it holds (Gym's `daily_calories` vs
// Individual's `daily_calories_target`); this component only ever renders
// real numbers, never a fabricated target (Part 16/29).
export default function NutritionSnapshotCard({ context, href, calories, proteinG, carbsG, fatsG, hasPlan }: NutritionSnapshotCardProps) {
  const tokens = resolveTokens(context)
  if (!hasPlan) return null

  return (
    <Link href={href} className="block">
      <Card context={context} variant="interactive">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: tokens.accentSecondary }}>Nutrition today</span>
            {calories ? (
              <p className="text-white font-syne font-bold text-lg mt-1">{calories.toLocaleString('en-IN')} kcal target</p>
            ) : (
              <p className="text-white/60 text-sm mt-1">See what to eat today, and why.</p>
            )}
          </div>
          <span className="text-white/25 text-xs shrink-0">View →</span>
        </div>
        {(proteinG || carbsG || fatsG) && (
          <div className="flex gap-4 mt-3 text-xs font-mono">
            {proteinG ? <span className="text-green-400">{proteinG}g P</span> : null}
            {carbsG ? <span className="text-blue-400">{carbsG}g C</span> : null}
            {fatsG ? <span className="text-yellow-400">{fatsG}g F</span> : null}
          </div>
        )}
      </Card>
    </Link>
  )
}
