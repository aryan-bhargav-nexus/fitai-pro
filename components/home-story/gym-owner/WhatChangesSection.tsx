import StoryAtmosphere from '../shared/StoryAtmosphere'

// Chapter 5 opener — moves the visitor from "how the product works" to
// "what operationally changes for my business". Truthful, qualitative only:
// no numbers, no ROI, no guaranteed outcomes, no fake customer evidence.
const BEFORE = [
  'Member information lives across disconnected systems and interactions.',
  'Trainers manually piece together context, member by member.',
  'Follow-up is reactive — usually after something has already slipped.',
  'Important patterns stay buried in data you already collect.',
  'Management has limited visibility into what is happening across members.',
]
const WITH = [
  'Member context becomes connected into one evolving picture.',
  'Important changes become easier to identify — early.',
  'Trainers receive explainable intelligence, not raw data.',
  'Follow-up becomes structured instead of reactive.',
  'Management gains clearer operational visibility across the gym.',
]

export default function WhatChangesSection() {
  return (
    <section id="what-changes" className="relative isolate w-full py-20 md:py-28 px-4 sm:px-6" style={{ background: '#060606' }}>
      <StoryAtmosphere act={4} />
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#8B9CFF' }}>
            What changes for your gym
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white leading-tight mb-4">
            Connected context. Structured follow-up. Clearer visibility.
          </h2>
          <p className="text-white/50 text-base leading-relaxed">
            The same member information you already collect — turned into something your team can act on.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl p-7" style={{ background: 'rgba(13,13,13,0.85)', border: '1px solid #1a1a1a' }}>
            <div className="text-xs font-bold uppercase tracking-widest text-white/40 mb-5">Before Vytal</div>
            <ul className="space-y-4">
              {BEFORE.map((t) => (
                <li key={t} className="flex items-start gap-3 text-white/55 text-sm leading-relaxed">
                  <span className="mt-1 flex-shrink-0 text-white/25">—</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl p-7" style={{ background: 'rgba(59,130,246,0.07)', border: '1px solid rgba(99,102,241,0.35)' }}>
            <div className="text-xs font-bold uppercase tracking-widest mb-5" style={{ color: '#22D3EE' }}>With Vytal</div>
            <ul className="space-y-4">
              {WITH.map((t) => (
                <li key={t} className="flex items-start gap-3 text-white/80 text-sm leading-relaxed">
                  <span className="mt-0.5 flex-shrink-0" style={{ color: '#22D3EE' }}>✓</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
