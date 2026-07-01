'use client'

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
              background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            FitAI Pro
          </div>
          <div className="text-white/40 text-xs">
            by Nexus Intelligence
          </div>
          <div className="text-white/30 text-xs">
            AI-powered gym member onboarding
          </div>
        </div>

        <div className="text-white/20 text-sm text-center">
          © 2026 Nexus Intelligence. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
