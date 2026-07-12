'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'

// To publish a real walkthrough, set DEMO_VIDEO_URL to an embeddable URL
// (e.g. 'https://www.youtube.com/embed/XXXXXXXXXXX'). While it is empty,
// a polished placeholder with a play button is shown instead.
const DEMO_VIDEO_URL = ''

export default function ProductDemo() {
  const [playing, setPlaying] = useState(false)

  // No unfinished "coming soon" state on a sales-facing page — until a real
  // walkthrough video is published, this section simply doesn't render.
  if (!DEMO_VIDEO_URL) return null

  return (
    <section id="demo" className="relative w-full py-24 px-5 bg-black">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <span className="text-white/40 text-xs uppercase tracking-widest">See it in action</span>
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mt-3 mb-4">
            Watch Vytal build a plan
          </h2>
          <p className="text-white/55 text-base max-w-2xl mx-auto">
            From a body composition report to a personalised workout, nutrition plan and assessment —
            in a single flow.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6 }}
          className="relative rounded-2xl overflow-hidden aspect-video"
          style={{ border: '1px solid #1f1f1f', background: '#0a0a0a', boxShadow: '0 0 60px rgba(59,130,246,0.12)' }}
        >
          {DEMO_VIDEO_URL && playing ? (
            <iframe
              src={`${DEMO_VIDEO_URL}?autoplay=1`}
              title="Vytal product demo"
              className="absolute inset-0 w-full h-full"
              allow="accelerated-motion; autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              onClick={() => DEMO_VIDEO_URL && setPlaying(true)}
              className="group absolute inset-0 w-full h-full flex flex-col items-center justify-center"
              aria-label="Play product demo"
            >
              <div
                className="absolute inset-0"
                style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 45%, rgba(59,130,246,0.15), transparent 70%)' }}
              />
              <div
                className="relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-transform group-hover:scale-110"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 40px rgba(59,130,246,0.45)' }}
              >
                <span className="text-black text-2xl ml-1">▶</span>
              </div>
              <p className="relative z-10 mt-5 text-white/50 text-sm">
                {DEMO_VIDEO_URL ? 'Play the 90-second walkthrough' : 'Walkthrough video coming soon'}
              </p>
            </button>
          )}
        </motion.div>
      </div>
    </section>
  )
}
