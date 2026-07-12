interface SectionBoundaryProps {
  id: string
  label: string
  phase: string
  minHeight?: string
}

// Development-only structural marker for a not-yet-built home-story
// section. Used exclusively on the internal /home-preview route — never on
// the live production homepage (app/page.tsx) — so the approved section
// order can be reviewed end-to-end before each section is actually built
// in its own later phase.
export default function SectionBoundary({ id, label, phase, minHeight = '40vh' }: SectionBoundaryProps) {
  return (
    <section
      id={id}
      className="flex items-center justify-center px-6"
      style={{ minHeight, borderTop: '1px dashed #1a1a1a', borderBottom: '1px dashed #1a1a1a', background: '#050505' }}
    >
      <div className="text-center">
        <div className="text-white/25 text-xs uppercase tracking-widest mb-2">{phase}</div>
        <div className="text-white/50 font-syne font-bold text-lg">{label}</div>
      </div>
    </section>
  )
}
