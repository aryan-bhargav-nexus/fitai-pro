// Scene background system.
//
// Vytal V2 brand-kit pass: the prior per-act colour journey (blue -> indigo
// -> violet gradients, each with its own radial glow) is exactly the
// "decorative blue glow" the brand kit rules out — colour must communicate
// meaning, never decorate a background. Every act now renders the same
// flat matte-black/graphite tone the reference dashboard uses, no gradient,
// no glow. `SceneId`/`scene` prop kept as-is so no call site needs to
// change — this is a pure internal flattening, not a new component.
'use client'

export type SceneId = 1 | 2 | 3 | 4 | 5 | 6

export default function CinematicScene({ scene: _scene }: { scene: SceneId }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none bg-background" style={{ zIndex: -1 }} />
  )
}
