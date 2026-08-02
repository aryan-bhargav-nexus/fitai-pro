// Thin pass-through to the scene background system (see CinematicScene.tsx).
// Kept as its own module so section files don't need to know the renderer
// changed — same `act` prop, same behaviour.
'use client'

import CinematicScene from './CinematicScene'

type Act = 1 | 2 | 3 | 4 | 5 | 6

export default function StoryAtmosphere({ act }: { act: Act }) {
  return <CinematicScene scene={act} />
}
