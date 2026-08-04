'use client'

import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface AssessmentEditorProps {
  value: string
  onChange: (next: string) => void
  context?: BrandContext
}

// Vytal V2 Milestone 3 — the trainer assessment is prose, not JSON, so it
// stays a textarea, but styled to read as a real editing surface (soft
// border, comfortable line-height, generous padding) rather than a raw dev
// `<textarea rows={18}>`.
export default function AssessmentEditor({ value, onChange, context = 'gym' }: AssessmentEditorProps) {
  const tokens = resolveBrandTokens(context)
  return (
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      rows={14}
      placeholder="Write the trainer's assessment of this member…"
      className="w-full text-sm rounded-2xl p-4 resize-none outline-none leading-relaxed"
      style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
    />
  )
}
