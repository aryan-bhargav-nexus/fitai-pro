'use client'

import Link from 'next/link'

export default function Footer() {
  return (
    <footer
      className="py-12 px-4"
      style={{ borderTop: '1px solid #1a1a1a', background: '#000' }}
    >
      <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1 flex flex-col items-start gap-2">
          <div
            className="font-syne font-black text-xl"
            style={{
              background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Vytal
          </div>
          <div className="text-white/30 text-xs leading-relaxed max-w-[15rem]">
            The AI-powered fitness platform. One scan. Your entire plan.
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Platform</div>
          <Link href="/gyms" className="text-white/50 hover:text-white transition-colors text-sm">For Gyms</Link>
          <Link href="/trainers" className="text-white/50 hover:text-white transition-colors text-sm">For Trainers</Link>
          <Link href="/academies" className="text-white/50 hover:text-white transition-colors text-sm">For Academies</Link>
          <Link href="/individuals" className="text-white/50 hover:text-white transition-colors text-sm">For Individuals</Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Company</div>
          <Link href="/about" className="text-white/50 hover:text-white transition-colors text-sm">About</Link>
          <Link href="/demo" className="text-white/50 hover:text-white transition-colors text-sm">Sample Plan</Link>
          <Link href="/gyms" className="text-white/50 hover:text-white transition-colors text-sm">Book a Demo</Link>
          <a href="mailto:get.vital.ai@gmail.com" className="text-white/50 hover:text-white transition-colors text-sm">Contact</a>
          <Link href="/login" className="text-white/50 hover:text-white transition-colors text-sm">Login</Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Legal</div>
          <Link href="/terms" className="text-white/50 hover:text-white transition-colors text-sm">Terms &amp; Conditions</Link>
          <Link href="/privacy" className="text-white/50 hover:text-white transition-colors text-sm">Privacy Policy</Link>
          <a href="/legal/health-disclaimer.pdf" target="_blank" rel="noopener noreferrer" className="text-white/50 hover:text-white transition-colors text-sm">Health Disclaimer</a>
        </div>
      </div>

      <div className="max-w-6xl mx-auto mt-8 text-white/20 text-xs">
        © 2026 Vytal. All rights reserved.
      </div>

      <div className="max-w-6xl mx-auto mt-8 pt-6" style={{ borderTop: '1px solid #141414' }}>
        <p className="text-white/30 text-xs leading-relaxed text-center">
          Vytal is an AI-powered fitness assistant, not a medical service. Nothing here is certified
          medical, nutritional, or health advice, diagnosis, or treatment. Always consult a qualified
          doctor or professional before starting any workout, diet, or supplement — especially if you
          have a medical condition, injury, or take medication.
        </p>
      </div>
    </footer>
  )
}
