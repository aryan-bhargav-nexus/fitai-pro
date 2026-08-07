'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { Input } from '@/components/ui/Input'
import { resolveBrandTokens } from '@/lib/design/theme'
import { useDialogShell } from '@/lib/hooks/useDialogShell'
import { QrCode } from 'lucide-react'

const QR_LIFETIME = 60

interface QuickActionModalsProps {
  gymId: string | null
  isOwner: boolean
  addMemberLabel: string
  // Overview dashboard decluttering: the Check-in QR button is hidden there
  // (defaults to shown everywhere else, e.g. the Members page) while the QR
  // check-in feature itself — state, modal, generateQR, the API route — is
  // untouched and unconditional, so it's a pure render toggle, not a removal.
  showCheckInQR?: boolean
}

// Vytal V2 Milestone 3A — the "+ Member / + Trainer / Check-in QR" cluster,
// extracted out of the old monolithic GymDashboardClient so the Overview
// and Members pages (now real routes, not tabs — see the sidebar
// duplicate-nav removal) can both drop it in without duplicating ~150
// lines of modal state/JSX. Same handlers/APIs as before, no behavior
// change.
export default function QuickActionModals({ gymId, isOwner, addMemberLabel, showCheckInQR = true }: QuickActionModalsProps) {
  const router = useRouter()
  const supabase = createClient()
  const tokens = resolveBrandTokens('gym')

  const [showModal, setShowModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [creating, setCreating] = useState(false)
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null)

  const [showTrainerModal, setShowTrainerModal] = useState(false)
  const [trainerName, setTrainerName] = useState('')
  const [trainerEmail, setTrainerEmail] = useState('')
  const [creatingTrainer, setCreatingTrainer] = useState(false)
  const [trainerCreds, setTrainerCreds] = useState<{ email: string; password: string } | null>(null)

  const [showQRModal, setShowQRModal] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrCountdown, setQrCountdown] = useState(QR_LIFETIME)
  const [generatingQR, setGeneratingQR] = useState(false)
  const qrIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const qrCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => {
      if (qrIntervalRef.current) clearInterval(qrIntervalRef.current)
      if (qrCountdownRef.current) clearInterval(qrCountdownRef.current)
    }
  }, [])

  const generateQR = async () => {
    setGeneratingQR(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/attendance/qr-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      const QRCode = (await import('qrcode')).default
      const dataUrl = await QRCode.toDataURL(data.checkInUrl, { width: 280, margin: 2, color: { dark: '#000000', light: '#ffffff' } })
      setQrDataUrl(dataUrl)
      setQrCountdown(QR_LIFETIME)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate QR')
    } finally { setGeneratingQR(false) }
  }

  const openQRModal = async () => {
    setShowQRModal(true)
    await generateQR()
    qrCountdownRef.current = setInterval(() => setQrCountdown(c => (c <= 1 ? 0 : c - 1)), 1000)
    qrIntervalRef.current = setInterval(async () => { await generateQR() }, (QR_LIFETIME - 5) * 1000)
  }

  const closeQRModal = () => {
    setShowQRModal(false)
    setQrDataUrl(null)
    setQrCountdown(QR_LIFETIME)
    if (qrIntervalRef.current) clearInterval(qrIntervalRef.current)
    if (qrCountdownRef.current) clearInterval(qrCountdownRef.current)
  }

  const createMember = async () => {
    if (!newName.trim() || !newEmail.trim()) { toast.error('Please enter name and email'); return }
    setCreating(true)
    try {
      const res = await fetch('/api/create-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, email: newEmail, gymId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create member')
      toast.success('Member account created')
      setCreatedCreds({ email: newEmail, password: data.tempPassword })
      setNewName(''); setNewEmail('')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create member')
    } finally { setCreating(false) }
  }

  const createTrainer = async () => {
    if (!trainerName.trim() || !trainerEmail.trim()) { toast.error('Please enter name and email'); return }
    setCreatingTrainer(true)
    try {
      const res = await fetch('/api/create-trainer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trainerName, email: trainerEmail, gymId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create trainer')
      toast.success('Trainer account created')
      setTrainerCreds({ email: trainerEmail, password: data.tempPassword })
      setTrainerName(''); setTrainerEmail('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create trainer')
    } finally { setCreatingTrainer(false) }
  }

  // Focus trap, Escape-to-close, and focus restore — the same shared a11y
  // shell every other Modal/Sheet/Drawer in the app already uses; these
  // three were the one place that had bypassed it.
  const qrPanelRef = useDialogShell(showQRModal, closeQRModal)
  const memberPanelRef = useDialogShell(showModal, () => setShowModal(false))
  const trainerPanelRef = useDialogShell(showTrainerModal, () => setShowTrainerModal(false))

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {showCheckInQR && (
          <button
            onClick={openQRModal}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
            style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
          >
            <QrCode size={16} aria-hidden="true" /> Check-in QR
          </button>
        )}
        {isOwner && (
          <button
            onClick={() => { setTrainerCreds(null); setShowTrainerModal(true) }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
            style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
          >
            + Trainer
          </button>
        )}
        {isOwner && (
          <button
            onClick={() => { setCreatedCreds(null); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
            style={{ background: '#F5F5F7', color: '#0E0E10' }}
          >
            + {addMemberLabel}
          </button>
        )}
      </div>

      <AnimatePresence>
        {showQRModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/85" style={{ backdropFilter: 'blur(4px)' }} onClick={closeQRModal}>
            <motion.div ref={qrPanelRef} role="dialog" aria-modal="true" aria-label="QR Check-in" tabIndex={-1} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="w-full max-w-xs rounded-2xl p-6 text-center bg-surface-elevated border border-border outline-none" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-syne font-bold text-white">QR Check-in</h2>
                <button onClick={closeQRModal} aria-label="Close" className="w-7 h-7 rounded-full flex items-center justify-center text-white/40 hover:text-white bg-border">✕</button>
              </div>
              {generatingQR || !qrDataUrl ? (
                <div className="w-full max-w-[280px] aspect-square mx-auto flex items-center justify-center rounded-xl bg-surface">
                  <LoadingSpinner size={40} />
                </div>
              ) : (
                <img src={qrDataUrl} alt="QR Check-in" className="w-full max-w-[280px] aspect-square mx-auto rounded-xl" />
              )}
              <div className="mt-4">
                <div className={`font-mono font-bold text-2xl mb-1 ${qrCountdown > 10 ? 'text-accent' : 'text-danger'}`}>{qrCountdown}s</div>
                <p className="text-white/30 text-xs">Auto-refreshes before expiry. Members scan with phone camera.</p>
              </div>
              <button onClick={generateQR} disabled={generatingQR} className="mt-4 w-full py-2.5 rounded-xl text-sm font-semibold border border-border text-fg/50">↻ Refresh now</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80" style={{ backdropFilter: 'blur(4px)' }} onClick={() => setShowModal(false)}>
            <motion.div ref={memberPanelRef} role="dialog" aria-modal="true" aria-label={createdCreds ? 'Member created' : `Add New ${addMemberLabel}`} tabIndex={-1} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="w-full max-w-md rounded-2xl p-6 bg-surface-elevated border border-border outline-none" onClick={e => e.stopPropagation()}>
              {createdCreds ? (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Member created</h2>
                  <p className="text-white/40 text-sm mb-6">Share these login details.</p>
                  <div className="space-y-3 mb-6">
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Email</div><div className="px-4 py-3 rounded-xl font-mono text-sm break-all bg-surface border border-border text-accent">{createdCreds.email}</div></div>
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Temporary Password</div><div className="px-4 py-3 rounded-xl font-mono text-sm bg-surface border border-border text-accent">{createdCreds.password}</div></div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => { navigator.clipboard.writeText(`Email: ${createdCreds.email}\nPassword: ${createdCreds.password}`); toast.success('Copied') }} className="flex-1 py-3 rounded-xl text-white/80 text-sm font-medium border border-border">Copy</button>
                    <button onClick={() => { setCreatedCreds(null); setShowModal(false) }} className="flex-[2] py-3 rounded-xl font-bold text-white text-sm" style={{ background: '#3B82F6' }}>Done</button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Add New Member</h2>
                  <p className="text-white/40 text-sm mb-6">We&apos;ll create their account and show you login details to share.</p>
                  <div className="space-y-4 mb-6">
                    <div>
                      <label htmlFor="new-member-name" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Full Name</label>
                      <Input id="new-member-name" context="gym" type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Alex Johnson" />
                    </div>
                    <div>
                      <label htmlFor="new-member-email" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email Address</label>
                      <Input id="new-member-email" context="gym" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="alex@example.com" />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setShowModal(false)} className="flex-1 py-3 rounded-xl text-white/60 text-sm font-medium border border-border">Cancel</button>
                    <button onClick={createMember} disabled={creating} className="flex-[2] py-3 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2" style={{ background: '#3B82F6' }}>
                      {creating ? <><LoadingSpinner size={16} /> Creating...</> : 'Create Member →'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTrainerModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80" style={{ backdropFilter: 'blur(4px)' }} onClick={() => setShowTrainerModal(false)}>
            <motion.div ref={trainerPanelRef} role="dialog" aria-modal="true" aria-label={trainerCreds ? 'Trainer created' : 'Add Trainer'} tabIndex={-1} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="w-full max-w-md rounded-2xl p-6 bg-surface-elevated border border-border outline-none" onClick={e => e.stopPropagation()}>
              {trainerCreds ? (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Trainer created</h2>
                  <p className="text-white/40 text-sm mb-6">Share these login details.</p>
                  <div className="space-y-3 mb-6">
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Email</div><div className="px-4 py-3 rounded-xl font-mono text-sm break-all bg-surface border border-border text-accent-light">{trainerCreds.email}</div></div>
                    <div><div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-1">Temporary Password</div><div className="px-4 py-3 rounded-xl font-mono text-sm bg-surface border border-border text-accent-light">{trainerCreds.password}</div></div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => { navigator.clipboard.writeText(`Email: ${trainerCreds.email}\nPassword: ${trainerCreds.password}`); toast.success('Copied') }} className="flex-1 py-3 rounded-xl text-white/80 text-sm font-medium border border-border">Copy</button>
                    <button onClick={() => { setTrainerCreds(null); setShowTrainerModal(false) }} className="flex-[2] py-3 rounded-xl font-bold text-white text-sm" style={{ background: '#3B82F6' }}>Done</button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-syne font-bold text-xl text-white mb-2">Add Trainer</h2>
                  <p className="text-white/40 text-sm mb-6">Trainers can view and edit member plans. They cannot add or remove members.</p>
                  <div className="space-y-4 mb-6">
                    <div>
                      <label htmlFor="new-trainer-name" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Full Name</label>
                      <Input id="new-trainer-name" context="gym" type="text" value={trainerName} onChange={e => setTrainerName(e.target.value)} placeholder="Sam Trainer" />
                    </div>
                    <div>
                      <label htmlFor="new-trainer-email" className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email Address</label>
                      <Input id="new-trainer-email" context="gym" type="email" value={trainerEmail} onChange={e => setTrainerEmail(e.target.value)} placeholder="sam@gym.com" />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => setShowTrainerModal(false)} className="flex-1 py-3 rounded-xl text-white/60 text-sm font-medium border border-border">Cancel</button>
                    <button onClick={createTrainer} disabled={creatingTrainer} className="flex-[2] py-3 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2" style={{ background: '#3B82F6' }}>
                      {creatingTrainer ? <><LoadingSpinner size={16} /> Creating...</> : 'Create Trainer →'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
