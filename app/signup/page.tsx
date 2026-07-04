'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#1a1a1a')

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/signup-individual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not create your account.')
        setLoading(false)
        return
      }

      const supabase = createClient()
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
      if (signInErr) {
        toast.success('Account created! Please sign in.')
        router.push('/login')
        return
      }

      toast.success('Welcome to Vytal!')
      router.push('/onboard')
    } catch {
      toast.error('An unexpected error occurred.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: '#000' }}>
      <div className="hidden lg:flex flex-1 relative items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, rgba(59,130,246,0.06) 0%, transparent 70%)' }}
        />
        <div className="relative z-10 text-center px-12">
          <div
            className="font-syne font-black text-4xl mb-4"
            style={{
              background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Vytal
          </div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            Your own AI coach. A personalised plan from your body's real numbers — in 30 seconds.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12" style={{ borderLeft: '1px solid #1a1a1a' }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          <div className="lg:hidden mb-8">
            <div
              className="font-syne font-black text-3xl mb-2"
              style={{
                background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Vytal
            </div>
          </div>

          <h1 className="font-syne font-black text-3xl text-white mb-2">Start free</h1>
          <p className="text-white/40 mb-10">Create your account and build your first plan.</p>

          <form onSubmit={handleSignup} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                placeholder="Your name"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                onFocus={focus}
                onBlur={blur}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@email.com"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                onFocus={focus}
                onBlur={blur}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="At least 8 characters"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                onFocus={focus}
                onBlur={blur}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
              style={{
                background: loading ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                boxShadow: loading ? 'none' : '0 0 30px rgba(59,130,246,0.3)',
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.boxShadow = '0 0 50px rgba(59,130,246,0.6)' }}
              onMouseLeave={e => { if (!loading) e.currentTarget.style.boxShadow = '0 0 30px rgba(59,130,246,0.3)' }}
            >
              {loading ? (<><LoadingSpinner size={20} />Creating account...</>) : ('Create account →')}
            </button>
          </form>

          <p className="text-white/30 text-xs text-center mt-8">
            Already have an account?{' '}
            <Link href="/login" className="text-white/60 hover:text-white transition-colors">Sign in</Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}
