'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { Send, X } from 'lucide-react'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'
import type { VyraChatMessage } from '@/lib/vyra/types'
import { readVyraStream, createStreamRequestGuard } from '@/lib/vyra/stream'
import { VYRA_NAME, VYRA_POSITIONING } from '@/lib/individual/vyra'
import VyraOrb from '@/components/individual-app/VyraOrb'
import { resolveBrandTokens } from '@/lib/design/theme'
import { VYRA_TRIGGER_POSITION_CLASS } from '@/lib/design/layout'

// This widget only ever renders on the Gym member surface (Individual has
// its own VyraOverlay) — safe to resolve once at module scope.
const tokens = resolveBrandTokens('gym')

// Phase 3A Part 11 — shared internal message shape with Individual's VYRA
// (VyraOverlay.tsx). Gym's usage never populates the proposal fields since
// its capability table denies every mutation capability; this is a
// type-only consolidation, not a behavior change. Phase 4B Part 17/18 —
// this widget's visible branding is now VYRA too (VYRA_NAME, imported from
// the one source of truth, never a second hardcoded string) — only the
// name and presentation changed here; the read/advise-only capability gate
// (lib/vyra/capabilities.ts) is untouched and this component still posts to
// /api/chat, never /api/vyra/chat.
type Message = VyraChatMessage

interface AIChatProps {
  memberId: string
  /** Phase 2F — controlled-mode props. Omitted, this widget behaves exactly
   *  as before (self-toggling, no prefill). Supplied (by AIChatProvider),
   *  open state and the initial message are driven externally so a "Ask AI
   *  Trainer" trigger elsewhere on the page can open this same widget. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  initialPrefill?: string
  activeContext?: WorkoutAssistantActiveContext
}

export default function AIChat({ memberId, open: controlledOpen, onOpenChange, initialPrefill, activeContext }: AIChatProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = (next: boolean) => { if (onOpenChange) onOpenChange(next); else setUncontrolledOpen(next) }
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hi, I'm ${VYRA_NAME}. I can see your workout plan, nutrition plan, and body composition data — ask me anything about them.`,
    },
  ])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // Phase 3B Part 13/16/20 — same stale-stream guard + AbortController
  // pattern as VyraOverlay.tsx, sharing the same protocol reader. This
  // widget stays mounted (only CSS-hidden) across open/close, so the guard
  // matters even though `disabled={streaming}` already prevents overlapping
  // sends — real protection is on unmount (e.g. navigating away mid-stream).
  const guardRef = useRef(createStreamRequestGuard())
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (open) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  // Controlled open with a fresh prefill (e.g. "Ask AI Trainer" tapped from
  // an active exercise) populates the input once, ready to send.
  useEffect(() => {
    if (open && initialPrefill) setInput(initialPrefill)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrefill])

  useEffect(() => {
    return () => { abortRef.current?.abort() }
  }, [])

  const sendMessage = async () => {
    if (!input.trim() || streaming) return

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setStreaming(true)

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const requestId = guardRef.current.startNew()

    const assistantId = (Date.now() + 1).toString()
    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '' }])

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg.content, memberId, activeContext }),
        signal: controller.signal,
      })

      if (!res.ok) throw new Error('Chat failed')

      for await (const event of readVyraStream(res)) {
        if (!guardRef.current.isCurrent(requestId)) return

        if (event.type === 'text_delta') {
          setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: m.content + event.text } : m))
        } else if (event.type === 'error') {
          toast.error(event.message || 'Failed to get response. Please try again.')
          setMessages(prev => prev.filter(m => m.id !== assistantId))
          return
        }
      }
    } catch (err) {
      if (!guardRef.current.isCurrent(requestId)) return
      if (err instanceof DOMException && err.name === 'AbortError') return
      toast.error('Failed to get response. Please try again.')
      setMessages(prev => prev.filter(m => m.id !== assistantId))
    } finally {
      if (guardRef.current.isCurrent(requestId)) setStreaming(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        aria-label={open ? `Close ${VYRA_NAME}` : `Open ${VYRA_NAME}`}
        className={`${VYRA_TRIGGER_POSITION_CLASS} bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-6 w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl`}
        style={{
          background: open ? tokens.surface : 'transparent',
          border: open ? `1px solid ${tokens.border}` : 'none',
        }}
      >
        {open ? <X size={20} color={tokens.accent} aria-hidden="true" /> : <VyraOrb state={streaming ? 'thinking' : 'idle'} size={56} context="gym" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="fixed right-6 z-50 w-[380px] max-w-[calc(100vw-24px)] h-[min(520px,calc(100dvh-8rem))] rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            style={{
              bottom: 'calc(6rem + env(safe-area-inset-bottom))',
              background: tokens.background,
              border: `1px solid ${tokens.border}`,
              boxShadow: `0 20px 60px rgba(0,0,0,0.8), 0 0 0 1px ${tokens.accent}1A`,
            }}
          >
            <div
              className="flex items-center gap-3 px-4 py-3.5"
              style={{ borderBottom: `1px solid ${tokens.border}`, background: tokens.surface }}
            >
              <VyraOrb state={streaming ? 'thinking' : 'idle'} size={32} context="gym" />
              <div>
                <div className="font-semibold text-sm" style={{ color: tokens.textPrimary }}>{VYRA_NAME}</div>
                <div className="text-xs" style={{ color: tokens.textMuted }}>{VYRA_POSITIONING}</div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={`Close ${VYRA_NAME}`}
                className="ml-auto w-7 h-7 rounded-full flex items-center justify-center transition-colors"
                style={{ color: tokens.textMuted }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {/* Vytal OS §17/§27 — streamed responses were a plain, silent div;
                aria-live="polite" lets assistive tech pick up the completed
                answer instead of nothing (parity with VyraOverlay). */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite" style={{ scrollbarWidth: 'thin' }}>
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className="max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed"
                    style={{
                      background: msg.role === 'user'
                        ? tokens.accentGradient
                        : tokens.surface,
                      color: msg.role === 'user' ? '#000' : tokens.textSecondary,
                      border: msg.role === 'assistant' ? `1px solid ${tokens.border}` : 'none',
                      borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                    }}
                  >
                    {msg.content || (
                      <span className="flex gap-1">
                        {[0, 1, 2].map(i => (
                          <span
                            key={i}
                            className="w-1.5 h-1.5 rounded-full inline-block"
                            style={{
                              background: tokens.accent,
                              animation: `bounce 1.4s ease-in-out ${i * 0.2}s infinite`,
                            }}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
              <style>{`
                @keyframes bounce {
                  0%, 60%, 100% { transform: translateY(0); }
                  30% { transform: translateY(-6px); }
                }
              `}</style>
            </div>

            <div
              className="p-3"
              style={{ borderTop: `1px solid ${tokens.border}`, background: tokens.surface }}
            >
              <div
                className="flex items-end gap-2 rounded-xl px-3 py-2"
                style={{ background: tokens.background, border: `1px solid ${tokens.border}` }}
              >
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Ask ${VYRA_NAME}...`}
                  rows={1}
                  disabled={streaming}
                  className="flex-1 bg-transparent text-sm resize-none outline-none max-h-24"
                  style={{ lineHeight: 1.5, padding: '4px 0', color: tokens.textPrimary }}
                />
                <button
                  onClick={sendMessage}
                  disabled={!input.trim() || streaming}
                  aria-label="Send"
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 motion-safe:active:scale-[0.94]"
                  style={{
                    background: input.trim() && !streaming
                      ? tokens.accentGradient
                      : tokens.border,
                  }}
                >
                  <Send size={14} color={input.trim() && !streaming ? '#000' : tokens.textMuted} aria-hidden="true" />
                </button>
              </div>
              <p className="text-[10px] text-center mt-2" style={{ color: tokens.textMuted }}>Enter to send</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
