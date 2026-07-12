import { DEMO_LABEL } from '@/lib/home-story/memberStory'

interface DemoMemberBadgeProps {
  className?: string
}

// One restrained, consistent disclosure element (Website Phase 3, Part 5) —
// used next to Arjun's identity in product mockups so a reasonable visitor
// cannot mistake him for a real Vytal customer. Deliberately not repeated
// on every subordinate element on a page; see the components that use this
// for exactly where it's placed and why.
export default function DemoMemberBadge({ className = '' }: DemoMemberBadgeProps) {
  return (
    <span
      className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold tracking-wide uppercase ${className}`}
      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.5)' }}
    >
      {DEMO_LABEL}
    </span>
  )
}
