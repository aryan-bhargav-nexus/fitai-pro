import Link from 'next/link'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

interface EmptyStateProps {
  title: string
  description: string
  action?: { label: string; href: string }
}

// Every empty state in Vytal Individual teaches something true about the
// product and invites a specific next action — never a bare "nothing here"
// (Phase 0.3, Section 7 / IA Rule 10). Used across Training, Nutrition,
// Progress, and Insights until Phase 2–4 build the Intelligence modules that
// actually generate this content.
export default function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div
      className="rounded-2xl p-8 md:p-12 text-center max-w-lg"
      style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
    >
      <h2 className="font-syne font-bold text-xl text-white mb-3">{title}</h2>
      <p className="text-white/50 text-sm leading-relaxed mb-6">{description}</p>
      {action && (
        <Link
          href={action.href}
          className="inline-block px-5 py-2.5 rounded-xl font-semibold text-black text-sm"
          style={{ background: INDIVIDUAL_COLORS.gradient }}
        >
          {action.label}
        </Link>
      )}
    </div>
  )
}
