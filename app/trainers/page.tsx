import type { Metadata } from 'next'
import Link from 'next/link'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import { plansForAudience } from '@/lib/billing/plans'

export const metadata: Metadata = {
  title: 'Vytal for Personal Trainers',
  description: 'Run your own client roster on the same intelligence platform gyms trust — training and nutrition plans, adaptive check-ins, and an AI companion for every client you coach.',
  alternates: { canonical: '/trainers' },
  openGraph: {
    type: 'website',
    url: 'https://getvytal.in/trainers',
    siteName: 'Vytal',
    title: 'Vytal for Personal Trainers',
    description: 'Run your own client roster on the same intelligence platform gyms trust.',
  },
}

const inr = (n: number) => '₹' + n.toLocaleString('en-IN')

// Phase 5 Part 6/7/9 — the dedicated commercial path for independent
// Personal Trainers, distinct from both the Gym product (sales-led, Book a
// Demo only, no public pricing) and the gym-employed "Trainer Intelligence"
// language used throughout HomeStoryExperience (which describes trainers as
// gym staff, a different audience entirely). This page addresses a Personal
// Trainer running their own client roster and paying for their own
// subscription — the existing `trainer` PlanAudience in lib/billing/plans.ts.
//
// Self-serve by design (View Plans -> Get Started), never Book a Demo. The
// Elite tier's pricing is intentionally unconfirmed (provisionalPricing,
// Phase 5 Part 7/10) — its checkout button is disabled both here and at
// /get-started, and in the /api/razorpay/create-subscription route itself.
export default function TrainersPage() {
  const plans = plansForAudience('trainer')

  return (
    <main style={{ background: '#000' }}>
      <HomeNav />

      <section className="w-full pt-32 pb-20 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-block mb-5 px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest" style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: '#60A5FA' }}>
            For Personal Trainers
          </div>
          <h1 className="font-syne font-black text-white text-4xl sm:text-5xl leading-[1.1] mb-6">
            Your clients. Your plans. Vytal&rsquo;s intelligence.
          </h1>
          <p className="text-white/55 text-base sm:text-lg leading-relaxed max-w-xl mx-auto mb-9">
            Give every client on your roster an equipment-aware training plan, adaptive nutrition
            guidance, and VYRA — an AI companion that explains itself and never edits a plan without
            your client&rsquo;s confirmation. Built on the same platform gyms already run on.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="#plans"
              className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-black text-base text-center transition-opacity hover:opacity-90"
              style={{ background: 'linear-gradient(135deg, #60A5FA, #22D3EE)', boxShadow: '0 0 36px rgba(96,165,250,0.3)' }}
            >
              View Trainer Plans →
            </a>
            <Link
              href="/get-started?audience=trainer"
              className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-white text-base text-center transition-colors hover:bg-white/5"
              style={{ border: '1px solid rgba(255,255,255,0.15)' }}
            >
              Get Started
            </Link>
          </div>
        </div>
      </section>

      <section className="w-full py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto grid sm:grid-cols-3 gap-5 text-center">
          {[
            { title: 'Built for your roster', desc: 'Plans sized to how many clients you actually train — not a gym-scale platform you don’t need.' },
            { title: 'Every client, individually adaptive', desc: 'Each client gets their own equipment-aware training and nutrition plan that adapts to them.' },
            { title: 'VYRA does the explaining', desc: 'Your clients can ask why, understand their plan, and propose changes — always with your visibility.' },
          ].map(f => (
            <div key={f.title} className="rounded-2xl p-6" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
              <h3 className="font-syne font-bold text-white mb-2">{f.title}</h3>
              <p className="text-white/45 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="plans" className="w-full py-20 px-4 sm:px-6 scroll-mt-20">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#60A5FA' }}>Plans</div>
            <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">Sized to your client roster.</h2>
          </div>

          <div className="grid sm:grid-cols-3 gap-5">
            {plans.map(p => (
              <div
                key={p.key}
                className="rounded-3xl p-7 relative"
                style={{
                  background: p.highlight ? 'rgba(96,165,250,0.06)' : '#0a0a0a',
                  border: `1px solid ${p.highlight ? 'rgba(96,165,250,0.4)' : '#1a1a1a'}`,
                  opacity: p.provisionalPricing ? 0.7 : 1,
                }}
              >
                {p.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-black" style={{ background: 'linear-gradient(135deg, #60A5FA, #22D3EE)' }}>
                    Most popular
                  </div>
                )}
                <h3 className="font-syne font-bold text-lg text-white mb-1">{p.label.split(' — ')[0]}</h3>
                <p className="text-white/40 text-xs mb-4">Up to {p.memberCap} clients</p>
                {p.provisionalPricing ? (
                  <div className="text-white/50 text-sm font-semibold mb-5">Pricing coming soon</div>
                ) : (
                  <div className="text-white text-3xl font-syne font-black mb-5">
                    {inr(p.priceInr)}<span className="text-white/35 text-sm font-normal">/mo</span>
                  </div>
                )}
                <Link
                  href={p.provisionalPricing ? '#plans' : `/get-started?audience=trainer&tier=${p.key}`}
                  aria-disabled={p.provisionalPricing}
                  className="block text-center px-5 py-2.5 rounded-xl font-semibold text-sm transition-opacity"
                  style={
                    p.provisionalPricing
                      ? { background: '#1a1a1a', color: 'rgba(255,255,255,0.35)', pointerEvents: 'none' }
                      : { background: 'linear-gradient(135deg, #60A5FA, #22D3EE)', color: '#000' }
                  }
                >
                  {p.provisionalPricing ? 'Coming soon' : 'Get Started'}
                </Link>
              </div>
            ))}
          </div>

          <p className="text-white/25 text-[11px] text-center mt-8 max-w-md mx-auto leading-relaxed">
            Prefer to talk it through first? <Link href="/book-demo" className="underline hover:text-white/50">Book a short call</Link> — no obligation, and self-serve signup is always available above.
          </p>
        </div>
      </section>

      <HomeFooter />
    </main>
  )
}
