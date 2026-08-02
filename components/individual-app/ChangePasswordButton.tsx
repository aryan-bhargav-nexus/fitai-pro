'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { createBrowserClient } from '@supabase/ssr'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

// Reuses the exact same implicit-flow reset mechanism as
// /individual/forgot-password — there is no "change password while signed
// in" UI in this codebase yet, so the honest, safe option is to send the
// same reset-link email a signed-out person would get, with the same
// `?ctx=individual` branding on where it lands.
export default function ChangePasswordButton({ email }: { email: string }) {
  const [sending, setSending] = useState(false)

  const send = async () => {
    if (!email) return
    setSending(true)
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { flowType: 'implicit' } }
      )
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password?ctx=individual`,
      })
      if (error) { toast.error(error.message); return }
      toast.success('Reset link sent to your email.')
    } catch {
      toast.error('Could not send reset link. Please try again.')
    }
    setSending(false)
  }

  return (
    <button
      type="button"
      onClick={send}
      disabled={sending}
      className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0"
      style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}
    >
      {sending ? 'Sending...' : 'Change password'}
    </button>
  )
}
