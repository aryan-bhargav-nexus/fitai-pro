import { createClient } from '@/lib/supabase/server'
import { resolveBrandTokens } from '@/lib/design/theme'
import ChangePasswordButton from '@/components/individual-app/ChangePasswordButton'
import ReplayWalkthroughButtons from '@/components/individual-app/ReplayWalkthroughButtons'
import { getMyProfileContexts, labelContexts, type ProfileContext } from '@/lib/identity/multiProduct'
import ThemeToggle from '@/components/ui/ThemeToggle'
import SignOutLink from '@/components/analytics/SignOutLink'

// Settings — "How do I want this product to behave?" (Phase 0.3, Section 4).
// Phase 2 Part 11: only genuinely functional pieces are wired up (Account →
// password reset, sign out); Notifications and Units/Display have no
// backing preference store yet, so they're honestly marked, not faked.
export default async function IndividualSettingsPage() {
  const supabase = createClient()
  const tokens = resolveBrandTokens('individual')

  // Phase 1B: same proven pattern as the layout — getMyProfileContexts()
  // depends only on the session already on `supabase` (auth.uid()
  // server-side), not on auth.getUser()'s JS result, so it's started here
  // rather than after the auth+profile chain. `.catch()` is defense in
  // depth on top of the function's own internal error handling.
  const contextsPromise: Promise<ProfileContext[]> = getMyProfileContexts(supabase).catch(() => [])

  const { data: { user } } = await supabase.auth.getUser()
  const { data: profile } = await supabase.from('profiles').select('email').eq('user_id', user!.id).eq('audience', 'individual').single()

  // Phase 6.6 Part 20 — "Your Vytal Access." Informational/navigational
  // only; never exposes role/audience/gym_id literals (labelContexts
  // already produces human-readable labels). Empty for a single-context
  // person — the section below simply doesn't render for them.
  const contexts = await contextsPromise
  const accessOptions = contexts.length > 1 ? await labelContexts(supabase, contexts) : []

  return (
    <div className="max-w-xl" data-tour="settings-overview">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Settings</h1>
      <p className="text-white/40 text-sm mb-8">How Vytal behaves for you.</p>

      <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: tokens.textMuted }}>Account</div>
      <div className="rounded-2xl overflow-hidden mb-8" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <div>
            <div className="text-white/80 text-sm font-medium">Email</div>
            <div className="text-white/30 text-xs mt-0.5">{profile?.email}</div>
          </div>
        </div>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <div>
            <div className="text-white/80 text-sm font-medium">Password</div>
            <div className="text-white/30 text-xs mt-0.5">Sends a reset link to your email</div>
          </div>
          <ChangePasswordButton email={profile?.email || ''} />
        </div>
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <div className="text-white/80 text-sm font-medium">Sign out everywhere</div>
            <div className="text-white/30 text-xs mt-0.5">End your session on this and every device</div>
          </div>
          <SignOutLink href="/auth/signout?next=/individual/login" className="text-xs px-4 py-2 rounded-xl font-semibold" style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}>
            Sign out
          </SignOutLink>
        </div>
      </div>

      {accessOptions.length > 1 && (
        <>
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: tokens.textMuted }}>Your Vytal Access</div>
          <div className="rounded-2xl overflow-hidden mb-8" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
            {accessOptions.map((opt, i) => (
              <div key={opt.profileId} className="flex items-center justify-between px-5 py-4" style={{ borderBottom: i < accessOptions.length - 1 ? `1px solid ${tokens.border}` : 'none' }}>
                <div>
                  <div className="text-white/80 text-sm font-medium">{opt.label}</div>
                  <div className="text-white/30 text-xs mt-0.5">{opt.sublabel}</div>
                </div>
                <a href={opt.route} className="text-xs px-4 py-2 rounded-xl font-semibold" style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}>
                  Open
                </a>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: tokens.textMuted }}>Walkthroughs</div>
      <div className="mb-8">
        <ReplayWalkthroughButtons />
      </div>

      <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: tokens.textMuted }}>Preferences</div>
      <div className="rounded-2xl overflow-hidden mb-8" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <div className="text-white/80 text-sm font-medium">Appearance</div>
            <div className="text-white/30 text-xs mt-0.5">Light or dark theme</div>
          </div>
          <ThemeToggle />
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        {[
          { label: 'Notification preferences', desc: 'Choose what Vytal proactively tells you, and when' },
          { label: 'Automation preferences', desc: 'Auto-apply minor plan changes, or ask every time' },
          { label: 'Units & display', desc: 'Metric or imperial, and other display preferences' },
        ].map((item, i, arr) => (
          <div key={item.label} className="flex items-center justify-between px-5 py-4" style={{ borderBottom: i < arr.length - 1 ? `1px solid ${tokens.border}` : 'none' }}>
            <div>
              <div className="text-white/60 text-sm font-medium">{item.label}</div>
              <div className="text-white/25 text-xs mt-0.5">{item.desc}</div>
            </div>
            <span className="text-white/20 text-[10px] uppercase tracking-widest shrink-0 ml-4">Coming soon</span>
          </div>
        ))}
      </div>
    </div>
  )
}
