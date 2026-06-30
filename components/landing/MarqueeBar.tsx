'use client'

const items = [
  'AI-Powered Plans', 'InBody Analysis', 'Member Portal', 'Instant Reports',
  'Trainer Assessments', 'Nutrition Planning', 'Progress Tracking',
  'AI-Powered Plans', 'InBody Analysis', 'Member Portal', 'Instant Reports',
  'Trainer Assessments', 'Nutrition Planning', 'Progress Tracking',
]

export default function MarqueeBar() {
  return (
    <div
      className="relative w-full overflow-hidden py-4"
      style={{
        background: 'linear-gradient(90deg, #0a0a0a 0%, #111 50%, #0a0a0a 100%)',
        borderTop: '1px solid #1a1a1a',
        borderBottom: '1px solid #1a1a1a',
      }}
    >
      <div
        className="flex gap-10 whitespace-nowrap"
        style={{ animation: 'marquee 35s linear infinite', width: 'max-content' }}
      >
        {items.map((item, i) => (
          <span key={i} className="flex items-center gap-10 font-mono text-sm font-medium" style={{ color: '#C9A84C' }}>
            {item}
            <span className="text-gold/30">✦</span>
          </span>
        ))}
      </div>
      <div
        className="absolute inset-y-0 left-0 w-24 z-10"
        style={{ background: 'linear-gradient(to right, #0a0a0a, transparent)' }}
      />
      <div
        className="absolute inset-y-0 right-0 w-24 z-10"
        style={{ background: 'linear-gradient(to left, #0a0a0a, transparent)' }}
      />
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  )
}
