'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import dynamic from 'next/dynamic'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

const LoginOrb = dynamic(() => import('@/components/login/LoginOrb'), { ssr: false })

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        toast.error(error.message)
        setLoading(false)
        return
      }

      if (!data.user) {
        toast.error('Login failed. Please try again.')
        setLoading(false)
        return
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, onboarding_complete')
        .eq('user_id', data.user.id)
        .single()

      if (profileError || !profile) {
        toast.error('Could not load your profile. Contact support.')
        setLoading(false)
        return
      }

      toast.success('Welcome back!')

      if (profile.role === 'super_admin') {
        router.push('/admin')
      } else if (profile.role === 'gym_owner') {
        router.push('/gym-dashboard')
      } else if (!profile.onboarding_complete) {
        router.push('/onboard')
      } else {
        router.push('/member-dashboard')
      }
    } catch {
      toast.error('An unexpected error occurred.')
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    if (!email) {
      toast.error('Enter your email above, then click Forgot password')
      return
    }
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Password reset link sent — check your email.')
    } catch {
      toast.error('Could not send reset link. Please try again.')
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: '#000' }}>
      <div className="hidden lg:flex flex-1 relative items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, rgba(201,168,76,0.06) 0%, transparent 70%)' }}
        />
        <LoginOrb />
        <div className="relative z-10 text-center px-12">
          <div
            className="font-syne font-black text-4xl mb-1"
            style={{
              background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            FitAI Pro
          </div>
          <div className="text-white/30 text-xs tracking-wide mb-4">by Nexus Intelligence</div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            AI-powered gym member onboarding in under 30 seconds
          </p>
        </div>
      </div>

      <div
        className="flex-1 flex items-center justify-center px-6 py-12"
        style={{ borderLeft: '1px solid #1a1a1a' }}
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          <div className="lg:hidden mb-8">
            <div
              className="font-syne font-black text-3xl"
              style={{
                background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              FitAI Pro
            </div>
            <div className="text-white/30 text-xs tracking-wide mt-1">by Nexus Intelligence</div>
          </div>

          <h1 className="font-syne font-black text-3xl text-white mb-2">Welcome back</h1>
          <p className="text-white/40 mb-10">Sign in to your account to continue</p>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@gym.com"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{
                  background: '#111',
                  border: '1px solid #1a1a1a',
                  outline: 'none',
                }}
                onFocus={e => (e.target.style.borderColor = 'rgba(201,168,76,0.5)')}
                onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{
                  background: '#111',
                  border: '1px solid #1a1a1a',
                  outline: 'none',
                }}
                onFocus={e => (e.target.style.borderColor = 'rgba(201,168,76,0.5)')}
                onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
              />
            </div>

            <div className="flex justify-end -mt-1">
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs text-white/40 hover:text-white transition-colors"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
              style={{
                background: loading ? 'rgba(201,168,76,0.5)' : 'linear-gradient(135deg, #C9A84C, #E8C97A)',
                boxShadow: loading ? 'none' : '0 0 30px rgba(201,168,76,0.3)',
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.boxShadow = '0 0 50px rgba(201,168,76,0.6)' }}
              onMouseLeave={e => { if (!loading) e.currentTarget.style.boxShadow = '0 0 30px rgba(201,168,76,0.3)' }}
            >
              {loading ? (
                <>
                  <LoadingSpinner size={20} />
                  Signing in...
                </>
              ) : (
                'Sign In →'
              )}
            </button>
          </form>

          <p className="text-white/20 text-xs text-center mt-8">
            Don't have an account? Contact your gym owner.
          </p>
        </motion.div>
      </div>
    </div>
  )
}
