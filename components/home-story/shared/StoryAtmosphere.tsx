// Final Visual Atmosphere Pass — a shared, lightweight background layer
// used by every section from Hero through the Footer to create a gradual
// colour journey (near-black/blue/cyan -> indigo -> violet -> blue+violet)
// without touching any section's actual content, copy, or layout.
//
// Deliberately CSS/SVG only (Part 7's explicit preference) — no image
// files, no new dependency, no `filter: blur()` anywhere (radial-gradient
// is naturally soft and far cheaper to paint/composite than a blur filter
// on a large element, which is the specific performance risk Part 26 warns
// about). Two reusable abstract SVG textures (a sparse dot field and a
// faint constellation of connecting lines) are blended across all 6 acts
// via opacity alone, rather than 6 separate image assets — satisfying
// "2-4 major atmospheric assets, reused and blended" at the restrained end
// (2) of that range.
//
// Positioning: `position: absolute; inset: 0; z-index: -1` inside a
// `position: relative` section (every section that uses this already has
// `className="relative ..."`) guarantees this layer paints behind ALL of
// that section's own content — including already-positioned elements like
// each section's own ambient glow divs — without requiring any change to
// that content's own z-index or stacking. Every section already paints an
// explicit opaque `background` colour of its own first, so this layer can
// never visually leak into a neighbouring section.
'use client'

import { useId } from 'react'

type Act = 1 | 2 | 3 | 4 | 5 | 6

interface ActConfig {
  // Two soft radial-gradient light fields, layered.
  glowA: string
  glowB: string
  // Opacity of the shared dot-field texture (always present, very faint).
  dotOpacity: number
  // Opacity of the shared connection-line texture (0 = omitted entirely).
  linesOpacity: number
}

// Colour anchors: Act 1 uses only the existing brand blue (#3B82F6) and
// cyan (#22D3EE) — nothing new. Acts 2-5 gradually introduce indigo
// (#6366F1/#4F46E5) then violet (#8B5CF6) then a touch of magenta/purple
// (#A855F7), each act sharing a hue with its neighbour so no boundary is a
// hard colour jump. Act 6 folds blue back in alongside the violet the
// journey has accumulated — "come full circle." All opacities stay within
// the 0.05-0.14 range already used by Hero/Great Zoom Out's own existing
// ambient glows, so nothing here reads as a new visual intensity.
const ACT_CONFIG: Record<Act, ActConfig> = {
  1: {
    glowA: 'radial-gradient(ellipse 60% 50% at 75% 30%, rgba(59,130,246,0.10) 0%, transparent 70%)',
    glowB: 'radial-gradient(ellipse 50% 40% at 15% 80%, rgba(34,211,238,0.06) 0%, transparent 70%)',
    dotOpacity: 0.02,
    linesOpacity: 0,
  },
  2: {
    glowA: 'radial-gradient(ellipse 65% 55% at 20% 20%, rgba(59,130,246,0.08) 0%, transparent 70%)',
    glowB: 'radial-gradient(ellipse 55% 45% at 85% 75%, rgba(99,102,241,0.08) 0%, transparent 70%)',
    dotOpacity: 0.025,
    linesOpacity: 0.02,
  },
  3: {
    glowA: 'radial-gradient(ellipse 60% 55% at 80% 25%, rgba(99,102,241,0.10) 0%, transparent 70%)',
    glowB: 'radial-gradient(ellipse 55% 50% at 15% 75%, rgba(139,92,246,0.08) 0%, transparent 70%)',
    dotOpacity: 0.03,
    linesOpacity: 0.045,
  },
  4: {
    glowA: 'radial-gradient(ellipse 70% 60% at 25% 30%, rgba(99,102,241,0.12) 0%, transparent 70%)',
    glowB: 'radial-gradient(ellipse 65% 55% at 80% 70%, rgba(139,92,246,0.12) 0%, transparent 70%)',
    dotOpacity: 0.035,
    linesOpacity: 0.06,
  },
  5: {
    glowA: 'radial-gradient(ellipse 60% 50% at 80% 30%, rgba(139,92,246,0.10) 0%, transparent 70%)',
    glowB: 'radial-gradient(ellipse 50% 45% at 20% 75%, rgba(168,85,247,0.06) 0%, transparent 70%)',
    dotOpacity: 0.025,
    linesOpacity: 0.03,
  },
  6: {
    glowA: 'radial-gradient(ellipse 65% 55% at 50% 20%, rgba(59,130,246,0.12) 0%, transparent 70%)',
    glowB: 'radial-gradient(ellipse 55% 50% at 50% 90%, rgba(139,92,246,0.10) 0%, transparent 70%)',
    dotOpacity: 0.02,
    linesOpacity: 0.02,
  },
}

// Sparse dot field — a tileable SVG pattern, always present, extremely
// faint. Reads as "data texture" rather than a graphic. Uses React's
// useId() for the <pattern> id — this component renders once per section
// (12 times on the homepage), and SVG ids are global to the document, so a
// hardcoded id would be duplicated 12 times over (invalid HTML, and some
// browsers would then resolve `url(#id)` to the wrong/first pattern for
// every instance after the first).
function DotField({ opacity }: { opacity: number }) {
  const patternId = useId()
  if (opacity <= 0) return null
  return (
    <svg aria-hidden="true" className="absolute inset-0 w-full h-full" style={{ opacity }}>
      <defs>
        <pattern id={patternId} width="42" height="42" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="#fff" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  )
}

// Faint constellation of connecting lines — the "intelligence/network"
// motif, only used where the narrative calls for it (Acts 2-5, most
// present in 3-4). Hidden on mobile for the busier acts (Part 23's
// explicit mobile-reduction instruction) — the dot field and colour glows
// alone still carry the atmosphere on small screens.
function NetworkLines({ opacity }: { opacity: number }) {
  if (opacity <= 0) return null
  const points = [
    [8, 15], [28, 8], [52, 22], [74, 12], [90, 30],
    [18, 45], [45, 50], [68, 42], [88, 58],
    [12, 78], [38, 85], [62, 76], [85, 88],
  ]
  const edges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [6, 10], [10, 11], [11, 12], [8, 12],
  ]
  return (
    <svg
      aria-hidden="true"
      className="hidden md:block absolute inset-0 w-full h-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ opacity }}
    >
      {edges.map(([a, b], i) => (
        <line
          key={i}
          x1={points[a][0]} y1={points[a][1]} x2={points[b][0]} y2={points[b][1]}
          stroke="#fff" strokeWidth="0.12"
        />
      ))}
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.4" fill="#fff" />
      ))}
    </svg>
  )
}

export default function StoryAtmosphere({ act }: { act: Act }) {
  const config = ACT_CONFIG[act]
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: -1 }}>
      <div className="absolute inset-0" style={{ backgroundImage: config.glowA }} />
      <div className="absolute inset-0" style={{ backgroundImage: config.glowB }} />
      <DotField opacity={config.dotOpacity} />
      <NetworkLines opacity={config.linesOpacity} />
    </div>
  )
}
