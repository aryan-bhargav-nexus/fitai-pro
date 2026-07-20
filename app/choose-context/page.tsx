import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMyProfileContexts, labelContexts } from '@/lib/identity/multiProduct'
import ContextChooserClient from './ContextChooserClient'

// Vytal — Phase 6.6 Part 19. A premium, lightweight chooser shown only when
// it's actually useful: a person with more than one valid Vytal product
// context, and no recorded last-used context to route them directly. A
// single-context person never sees this page at all (middleware/login
// routing sends them straight to their one destination).
export default async function ChooseContextPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const contexts = await getMyProfileContexts(supabase)
  if (contexts.length === 0) redirect('/login')
  if (contexts.length === 1) {
    const { resolveHomeForProfile } = await import('@/lib/product-context')
    redirect(resolveHomeForProfile(contexts[0]))
  }

  const options = await labelContexts(supabase, contexts)

  return <ContextChooserClient options={options} />
}
