'use client'

import Link from 'next/link'

export default function Footer() {
  return (
    <footer
      className="py-12 px-4"
      style={{ borderTop: '1px solid #1a1a1a', background: '#000' }}
    >
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-col items-center md:items-start gap-1">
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
          <div className="text-white/30 text-xs">
            AI fitness &amp; health, personalised
          </div>
        </div>

        <div className="flex flex-col items-center md:items-end gap-2">
          <div className="flex gap-5 text-sm">
            <Link href="/terms" className="text-white/40 hover:text-white transition-colors">Terms</Link>
            <Link href="/privacy" className="text-white/40 hover:text-white transition-colors">Privacy</Link>
            <Link href="/login" className="text-white/40 hover:text-white transition-colors">Login</Link>
          </div>
          <div className="text-white/20 text-sm text-center md:text-right">
            © 2026 Vytal. All rights reserved.
          </div>
        </div>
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
