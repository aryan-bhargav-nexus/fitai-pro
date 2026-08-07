'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

// Standalone post-onboarding BCA upload — reached from the Home reminders
// (Phase 2 Part 7/8) or directly from Progress. Same shared upload/extract/
// generate-plans sequence as onboarding's BCA step, just without the rest of
// the profile wizard around it.
export default function BcaUploadForm() {
  const router = useRouter()
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleFile = (file: File | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file.'); return }
    if (file.size > 10 * 1024 * 1024) { toast.error('Image must be under 10MB.'); return }
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = () => setImagePreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const submit = async () => {
    if (!imageFile) { toast.error('Choose a BCA report photo first.'); return }
    setSubmitting(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/individual/login'); return }

      const uploadForm = new FormData()
      uploadForm.append('file', imageFile)
      uploadForm.append('memberId', user.id)
      uploadForm.append('audience', 'individual')
      const uploadRes = await fetch('/api/upload-inbody', { method: 'POST', body: uploadForm })
      if (!uploadRes.ok) {
        const { error } = await uploadRes.json()
        throw new Error(error || 'Failed to upload your BCA image')
      }
      const { path } = await uploadRes.json()

      const extractRes = await fetch('/api/extract-inbody', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, memberId: user.id, audience: 'individual' }),
      })
      if (!extractRes.ok) {
        let msg = 'Failed to read your BCA report. Please upload a clear photo and try again.'
        try { const j = await extractRes.json(); if (j?.error) msg = j.error } catch {}
        throw new Error(msg)
      }

      const generateRes = await fetch('/api/generate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: user.id, source: 'bca', audience: 'individual' }),
      })
      if (!generateRes.ok) {
        let msg = 'Your BCA was saved, but we could not refresh your plan.'
        try { const j = await generateRes.json(); if (j?.error) msg = j.error } catch {}
        throw new Error(msg)
      }

      toast.success('New BCA added — your plan has been refreshed.')
      router.push('/individual/app/progress')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
      setSubmitting(false)
    }
  }

  if (submitting) {
    return (
      // min-h matches the dropzone+button it replaces (image preview at
      // max-h-64 plus the submit button below) so submitting doesn't yank
      // the rest of the page up.
      <div className="rounded-2xl p-10 text-center min-h-[440px] flex flex-col items-center justify-center" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        <LoadingSpinner size={32} />
        <p className="text-sm mt-4" style={{ color: tokens.textMuted }}>Reading your report and refreshing your plan...</p>
      </div>
    )
  }

  return (
    <div>
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0] || null) }}
        className="rounded-2xl p-8 text-center transition-all"
        style={{ background: tokens.surface, border: `1.5px dashed ${dragging ? tokens.accent : tokens.border}` }}
      >
        {imagePreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imagePreview} alt="BCA report preview" className="max-h-64 mx-auto rounded-lg mb-3" />
        ) : (
          <p className="text-sm mb-3" style={{ color: tokens.textMuted }}>Drag &amp; drop your BCA report photo, or</p>
        )}
        <label className="inline-block px-5 py-2.5 rounded-xl font-semibold text-black text-sm cursor-pointer" style={{ background: '#F5F5F7' }}>
          {imagePreview ? 'Choose a different photo' : 'Choose a photo'}
          <input type="file" accept="image/*" className="hidden" onChange={e => handleFile(e.target.files?.[0] || null)} />
        </label>
      </div>

      <button
        type="button"
        disabled={!imageFile}
        onClick={submit}
        className="w-full py-4 rounded-xl font-bold text-black text-base mt-4 transition-all disabled:opacity-40"
        style={{ background: '#F5F5F7', cursor: imageFile ? 'pointer' : 'not-allowed' }}
      >
        Analyze my BCA →
      </button>
    </div>
  )
}
