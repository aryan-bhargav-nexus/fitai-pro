import type { Metadata } from 'next'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import BookDemoForm from '@/components/book-demo/BookDemoForm'

export const metadata: Metadata = {
  title: 'Book a Demo',
  description: 'See what Vytal could look like inside your gym. Tell us a little about your gym and we’ll arrange a conversation.',
  robots: { index: false, follow: false },
}

// Website Phase 9 — the new site's dedicated Book a Demo destination.
// Replaces `/gyms#founding-partner` (the old landing page's qualification
// form) as the target of every new-site "Book a Demo" CTA, resolving the
// Founder-reported issue of the new site sending visitors back into the
// old landing-page experience. Reuses HomeNav/HomeFooter directly so this
// page shares the exact same navigation, branding and footer as
// `/home-preview` — genuinely "the same website," not a separate form
// page bolted on.
export default function BookDemoPage() {
  return (
    <main style={{ background: '#000' }}>
      <HomeNav />

      <section className="w-full pt-32 pb-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-12 lg:gap-16 items-start">
          <div className="text-center lg:text-left lg:sticky lg:top-32">
            <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#22D3EE' }}>See Vytal in action</div>
            <h1 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
              Let&rsquo;s see what Vytal could look like inside your gym.
            </h1>
            <p className="text-white/50 text-base leading-relaxed max-w-md mx-auto lg:mx-0 mb-8">
              Tell us a little about your gym. We&rsquo;ll use the conversation to understand your
              current member workflow and show you where Vytal could fit.
            </p>

            <div className="text-left max-w-md mx-auto lg:mx-0 rounded-2xl p-5" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
              <div className="text-white/30 text-[11px] uppercase tracking-widest mb-3">What the demo covers</div>
              <ul className="space-y-2.5">
                {[
                  'How Vytal would work with your current member data',
                  'How Trainer Intelligence prioritizes attention across your gym',
                  'What your team would actually see, day to day',
                ].map(item => (
                  <li key={item} className="flex items-start gap-2.5 text-white/60 text-sm leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: '#3B82F6' }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <BookDemoForm />
        </div>
      </section>

      <HomeFooter />
    </main>
  )
}
