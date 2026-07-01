'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>('checking')
  const [errorMsg, setErrorMsg] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    ;(async () => {
      try {
        const url = new URL(window.location.href)
        const errDesc = url.searchParams.get('error_description')
        if (errDesc) {
          setErrorMsg(errDesc)
          setStatus('error')
          return
        }
        const code = url.searchParams.get('code')
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) {
            setErrorMsg('This reset link is invalid or has expired. Please request a new one.')
            setStatus('error')
            return
          }
        }
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          setErrorMsg('This reset link is invalid or has expired. Please request a new one.')
          setStatus('error')
          return
        }
        setStatus('ready')
      } catch {
        setErrorMsg('Something went wrong opening this link. Please request a new one.')
        setStatus('error')
      }
    })()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    if (password !== confirm) {
      toast.error('Passwords do not match')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      toast.error(error.message)
      setSaving(false)
      return
    }
    toast.success('Password updated — please sign in.')
    await supabase.auth.signOut()
    router.push('/login')
  }

  const inputStyle = { background: '#111', border: '1px solid #1a1a1a', outline: 'none' } as const

  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: '#000' }}>
      <div className="w-full max-w-sm">
        <div
          className="font-syne font-black text-3xl mb-1 text-center"
          style={{ background: 'linear-gradient(135deg, #C9A84C, #E8C97A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
        >
          FitAI Pro
        </div>
        <div className="text-white/30 text-xs tracking-wide text-center mb-8">by Nexus Intelligence</div>

        {status === 'checking' && (
          <div className="flex items-center justify-center gap-3 text-white/50 text-sm">
            <LoadingSpinner size={20} /> Verifying your link...
          </div>
        )}

        {status === 'error' && (
          <div className="text-center">
            <h1 className="font-syne font-bold text-2xl text-white mb-3">Link expired</h1>
            <p className="text-white/40 text-sm mb-6">{errorMsg}</p>
            <a
              href="/login"
              className="inline-block px-6 py-3 rounded-xl font-bold text-black text-sm"
              style={{ background: 'linear-gradient(135deg, #C9A84C, #E8C97A)' }}
            >
              Back to login
            </a>
          </div>
        )}

        {status === 'ready' && (
          <>
            <h1 className="font-syne font-black text-3xl text-white mb-2">Set a new password</h1>
            <p className="text-white/40 mb-8 text-sm">Choose a password for your account.</p>
            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">New password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Confirm password</label>
                <input
                  type="password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                  style={inputStyle}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 rounded-xl font-bold text-black text-base flex items-center justify-center gap-3"
                style={{ background: saving ? 'rgba(201,168,76,0.5)' : 'linear-gradient(135deg, #C9A84C, #E8C97A)' }}
              >
                {saving ? (<><LoadingSpinner size={20} /> Saving...</>) : 'Update password →'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
