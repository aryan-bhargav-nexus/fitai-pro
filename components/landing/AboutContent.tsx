'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'

const principles = [
  {
    title: 'Personalization for everyone',
    body: 'The quality of guidance a person gets shouldn’t depend on whether they can afford one-on-one coaching.',
  },
  {
    title: 'Honesty over hype',
    body: 'We’d rather tell someone a goal needs more time than set them up to fail with an unrealistic promise.',
  },
  {
    title: 'A tool, not a replacement',
    body: 'Vytal is built to support coaches and members — not to pretend to be a doctor, dietitian or trainer.',
  },
]

// About page polish (Phase 3 brand pass) — now shares HomeNav/HomeFooter
// with the rest of the site instead of its own one-off nav and Footer, so
// this reads as the same site rather than a bolted-on page. The blue→cyan
// gradient is pulled back to two signature moments (the headline and the
// closing CTA) instead of appearing on nearly every element; everything
// else uses plain white/opacity text so those two moments still stand out.
export default function AboutContent() {
  return (
    <main className="bg-black">
      <HomeNav />

      <section className="max-w-3xl mx-auto px-5 pt-40 pb-20 text-center">
        <motion.span
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="inline-block text-xs font-semibold uppercase tracking-widest mb-6"
          style={{ color: '#22D3EE' }}
        >
          Our story
        </motion.span>
        <motion.h1
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
          className="font-syne font-black text-4xl sm:text-5xl md:text-6xl leading-[1.05] mb-6"
          style={{ background: 'linear-gradient(135deg, #ffffff 0%, #3B82F6 130%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
        >
          Built from a simple question
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
          className="text-white/60 text-lg leading-relaxed"
        >
          Why does truly personalised fitness guidance only reach the few people who can afford a
          dedicated trainer?
        </motion.p>
      </section>

      <section className="max-w-3xl mx-auto px-5 pb-20 md:pb-24">
        <div className="rounded-2xl p-7 sm:p-9 space-y-5" style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}>
          <p className="text-white/65 text-base leading-relaxed">
            In most gyms, a member fills a form, gets a body composition report, and then receives a
            generic plan — because personalising for every single member by hand simply doesn&rsquo;t scale.
            The people who get real, individual attention are usually the ones paying for private
            coaching.
          </p>
          <p className="text-white/65 text-base leading-relaxed">
            Vytal exists to close that gap. It turns a person&rsquo;s body composition data into personalised
            workout guidance, nutrition and a fitness assessment in seconds — so a gym, trainer or
            academy can give <em>every</em> member that experience, without adding hours of manual work.
          </p>
          <p className="text-white/65 text-base leading-relaxed">
            It&rsquo;s early, and we&rsquo;re building carefully — with a small group of founding partners, honest
            about what the product does and doesn&rsquo;t do, and clear that Vytal is an assistant that
            supports professionals rather than replacing them.
          </p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-5 pb-20 md:pb-24">
        <div className="rounded-2xl p-7 sm:p-9 flex flex-col sm:flex-row items-start gap-6" style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}>
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center font-syne font-black text-2xl text-white shrink-0"
            style={{ background: '#111', border: '1px solid #262626' }}
          >
            AB
          </div>
          <div>
            <div className="text-white font-semibold text-lg">Aryan Bhargav</div>
            <div className="text-white/40 text-sm mb-3">Founder, Vytal</div>
            <p className="text-white/60 text-sm leading-relaxed">
              &ldquo;I kept seeing the same thing: great coaches who genuinely wanted to personalise for
              everyone, but not enough hours in the day to do it. Vytal is my attempt to give them that
              time back — and to make good, individual guidance something every member can actually
              get.&rdquo;
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-5 pb-24 md:pb-32">
        <h2 className="font-syne font-black text-2xl sm:text-3xl text-white text-center mb-10">What we believe</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {principles.map((p) => (
            <div key={p.title} className="rounded-2xl p-6" style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}>
              <h3 className="text-white font-semibold mb-2">{p.title}</h3>
              <p className="text-white/55 text-sm leading-relaxed">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-5 pb-24 md:pb-32 text-center">
        <Link href="/book-demo" className="inline-block px-8 py-4 rounded-full font-semibold text-black text-base" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 36px rgba(59,130,246,0.4)' }}>
          Book a live demo →
        </Link>
      </section>

      <HomeFooter />
    </main>
  )
}
