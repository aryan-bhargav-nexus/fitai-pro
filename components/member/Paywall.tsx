import Link from 'next/link'
import { Lock } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import type { ThemeContext } from '@/lib/design/memberTokens'

interface PaywallProps {
  title: string
  desc: string
  context?: ThemeContext
}

export default function Paywall({ title, desc, context = 'gym' }: PaywallProps) {
  return (
    <Card context={context} padding="lg" className="text-center">
      <Lock size={24} className="mx-auto mb-3 text-white/40" aria-hidden="true" />
      <h3 className="font-syne font-bold text-xl text-white mb-2">{title}</h3>
      <p className="text-white/50 mb-6 max-w-md mx-auto">{desc}</p>
      <Link href="/upgrade"><Button variant="primary" context={context}>Subscribe to unlock →</Button></Link>
    </Card>
  )
}
