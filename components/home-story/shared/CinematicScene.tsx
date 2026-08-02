// Scene background system — Phase 3 polish pass.
//
// Replaces the previous "cinematic" system (6 animated scenes, each with
// layered drifting radial gradients, a rotating conic-gradient sweep,
// SVG node networks with glow filters, and animated film-grain turbulence)
// with a flat, calm, static tint per act. The story still moves through a
// deliberate colour journey (blue -> indigo -> violet -> blue/cyan) so each
// section still feels distinct, but nothing animates and nothing glows —
// per the brand polish objective to cut decorative gradient/motion noise.
//
// SAFETY: same contract as before — renders exactly where the old
// implementation did, an `absolute inset-0; z-index:-1` layer INSIDE each
// already-`relative` section, painting above that section's opaque
// background and below its content. No transform/filter/overflow added to
// any section parent.
'use client'

export type SceneId = 1 | 2 | 3 | 4 | 5 | 6

// One quiet base tone per act plus a single soft, static glow — no drift,
// no rotation, no grain, no glowing node networks.
const SCENES: Record<SceneId, { base: string; glow: string }> = {
  1: {
    base: 'linear-gradient(155deg, #070d1c 0%, #050912 55%, #030509 100%)',
    glow: 'radial-gradient(ellipse 70% 55% at 78% 22%, rgba(59,130,246,0.10) 0%, transparent 70%)',
  },
  2: {
    base: 'linear-gradient(160deg, #0a0f1e 0%, #070a16 55%, #04050c 100%)',
    glow: 'radial-gradient(ellipse 65% 55% at 20% 22%, rgba(59,130,246,0.08) 0%, transparent 70%)',
  },
  3: {
    base: 'linear-gradient(160deg, #0c0d1e 0%, #090a18 55%, #05050e 100%)',
    glow: 'radial-gradient(ellipse 65% 55% at 78% 26%, rgba(99,102,241,0.09) 0%, transparent 70%)',
  },
  4: {
    base: 'linear-gradient(160deg, #0c0d1f 0%, #0a0a19 55%, #05050f 100%)',
    glow: 'radial-gradient(ellipse 70% 55% at 26% 28%, rgba(99,102,241,0.09) 0%, transparent 70%)',
  },
  5: {
    base: 'linear-gradient(165deg, #0a0917 0%, #080814 55%, #04040c 100%)',
    glow: 'radial-gradient(ellipse 65% 55% at 78% 26%, rgba(139,92,246,0.08) 0%, transparent 70%)',
  },
  6: {
    base: 'linear-gradient(180deg, #090a17 0%, #07091a 55%, #030612 100%)',
    glow: 'radial-gradient(ellipse 70% 55% at 50% 12%, rgba(59,130,246,0.09) 0%, transparent 70%)',
  },
}

export default function CinematicScene({ scene }: { scene: SceneId }) {
  const { base, glow } = SCENES[scene]
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: -1 }}>
      <div className="absolute inset-0" style={{ background: base }} />
      <div className="absolute inset-0" style={{ background: glow }} />
    </div>
  )
}
