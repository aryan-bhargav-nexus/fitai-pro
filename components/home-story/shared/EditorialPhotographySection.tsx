'use client'

import { motion, useReducedMotion } from 'framer-motion'
import Image from 'next/image'
import { Dumbbell, Users, ScanLine, Salad, Smartphone, MessageCircle, type LucideIcon } from 'lucide-react'
import PhotographyBlock from '@/components/marketing/PhotographyBlock'

// Website Phase 2 (Marketing) — a pacing beat between the data-heavy
// sections above and below it. Per the brand kit, editorial photography is
// as much a part of the storytelling rhythm as the product mocks are — a
// pure text/dashboard alternation reads flat. No real photography assets
// exist yet (see PhotographyBlock), so this section renders the frames the
// eventual shoot should cover, grounded in what Vytal actually touches, not
// generic stock-photo fitness imagery.
//
// Deliberately keyed by a `variant` string, not a `frames` prop carrying
// icon component references — the callers on /gyms, /trainers and
// /individual are Server Components, and passing a component reference as
// a prop across the server/client boundary breaks RSC serialization
// (`next build` failed on this exact shape during static generation).
// Every frame set lives inside this Client Component instead.
interface Frame {
  caption: string
  icon: LucideIcon
  /** Real production photograph, when the shoot has covered this frame — see PhotographyBlock. */
  image?: string
}

const VARIANTS: Record<'gym' | 'trainer' | 'individual', { eyebrow: string; frames: Frame[] }> = {
  gym: {
    eyebrow: 'The floor Vytal runs on',
    frames: [
      { caption: 'Training floor', icon: Dumbbell, image: '/images/editorial/training-floor.png' },
      { caption: 'Body composition scan', icon: ScanLine, image: '/images/editorial/bca-analysis.png' },
      { caption: 'Trainer, in the room', icon: Users, image: '/images/editorial/nutrition.png' },
    ],
  },
  trainer: {
    eyebrow: 'The practice Vytal supports',
    frames: [
      { caption: 'Session, one-on-one', icon: Dumbbell },
      { caption: 'Body composition scan', icon: ScanLine },
      { caption: 'Client check-in', icon: MessageCircle },
    ],
  },
  individual: {
    eyebrow: 'What Vytal is built around',
    frames: [
      { caption: 'Training, on your own terms', icon: Dumbbell },
      { caption: 'Nutrition, made concrete', icon: Salad },
      { caption: 'VYRA, always in reach', icon: Smartphone },
    ],
  },
}

interface EditorialPhotographySectionProps {
  variant?: keyof typeof VARIANTS
}

export default function EditorialPhotographySection({ variant = 'gym' }: EditorialPhotographySectionProps) {
  const reduceMotion = useReducedMotion()
  const { eyebrow, frames } = VARIANTS[variant]
  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' } as const, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' } as const, transition: { duration: 0.5, delay } }

  return (
    <section className="relative isolate w-full py-16 md:py-20 px-4 sm:px-6 bg-background">
      <motion.p {...reveal(0)} className="text-white/30 text-[11px] uppercase tracking-widest text-center mb-8">
        {eyebrow}
      </motion.p>
      <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        {frames.map((frame, i) => (
          <motion.div key={frame.caption} {...reveal(0.05 + i * 0.1)}>
            <PhotographyBlock caption={frame.image ? undefined : frame.caption} icon={frame.icon} aspect="4 / 5">
              {frame.image && (
                <Image src={frame.image} alt={frame.caption} fill quality={100} className="object-cover" />
              )}
            </PhotographyBlock>
          </motion.div>
        ))}
      </div>
    </section>
  )
}
