// Vytal Individual's own color system — deliberately distinct from the
// gym platform's black/cyan palette (see the project brief) while keeping
// the same brand blue, so the page feels different but unmistakably Vytal.
export const INDIVIDUAL_COLORS = {
  bg: '#071018',
  card: '#111827',
  cardBorder: 'rgba(255,255,255,0.08)',
  cardBorderHover: 'rgba(59,130,246,0.35)',
  blue: '#3B82F6',
  emerald: '#10B981',
  gradient: 'linear-gradient(135deg, #3B82F6, #10B981)',
  textMuted: '#9CA3AF',
  textFaint: '#5B6472',
} as const

export const glassCard = {
  background: 'rgba(17,24,39,0.55)',
  border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
} as const
