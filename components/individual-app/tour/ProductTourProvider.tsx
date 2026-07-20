'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { PRODUCT_TOUR_STEPS } from '@/lib/individual/productTourSteps'
import ProductTourOverlay from './ProductTourOverlay'

const LOCAL_KEY = 'vytal_product_walkthrough_seen'

interface ProductTourContextValue {
  active: boolean
  start: () => void
}

const ProductTourContext = createContext<ProductTourContextValue | null>(null)

// Settings' "Replay product walkthrough" button (Phase 5 Part 15) reads this.
export function useProductTour(): ProductTourContextValue {
  const ctx = useContext(ProductTourContext)
  if (!ctx) throw new Error('useProductTour must be used within ProductTourProvider')
  return ctx
}

interface ProductTourProviderProps {
  /** Phase 6 Part 19 — true once subscription_status is webhook-confirmed 'trialing' or 'active'. Both walkthroughs now share this gate. */
  entitlementActive: boolean
  children: React.ReactNode
}

// Phase 5 Part 10/11/12 / Phase 6 Part 19 — owns the tour's step position and
// persistence. Mounted inside IndividualShell, which does not unmount across
// /individual/app/* navigation, so this state survives every step's route
// change. Auto-triggers once, after real trial/paid entitlement activation
// (Phase 6 Part 19's sequence: authorization confirmed -> entitlement active
// -> first eligible login -> PWA walkthrough -> Product walkthrough) — no
// longer triggered by onboarding completion alone.
export default function ProductTourProvider({ entitlementActive, children }: ProductTourProviderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [active, setActive] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const eligibilityChecked = useRef(false)

  const finish = useCallback((markSeen: boolean) => {
    setActive(false)
    if (!markSeen) return
    try { localStorage.setItem(LOCAL_KEY, 'true') } catch { /* best effort */ }
    fetch('/api/individual/walkthrough', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'product', seen: true }),
    }).catch(() => { /* best effort — localStorage already recorded it */ })
  }, [])

  const goToStep = useCallback((index: number) => {
    if (index < 0) return
    if (index >= PRODUCT_TOUR_STEPS.length) { finish(true); return }
    const step = PRODUCT_TOUR_STEPS[index]
    setStepIndex(index)
    if (pathname !== step.route) router.push(step.route)
  }, [pathname, router, finish])

  const start = useCallback(() => {
    setActive(true)
    setStepIndex(0)
    const first = PRODUCT_TOUR_STEPS[0]
    if (pathname !== first.route) router.push(first.route)
  }, [pathname, router])

  const next = useCallback(() => goToStep(stepIndex + 1), [goToStep, stepIndex])
  const back = useCallback(() => goToStep(Math.max(0, stepIndex - 1)), [goToStep, stepIndex])
  const skip = useCallback(() => finish(true), [finish])

  useEffect(() => {
    if (eligibilityChecked.current) return
    eligibilityChecked.current = true
    let cancelled = false

    async function checkEligibility() {
      let productSeen = false
      let pwaSeen = false
      try { productSeen = localStorage.getItem(LOCAL_KEY) === 'true' } catch { /* treat as unseen */ }
      try { pwaSeen = localStorage.getItem('vytal_pwa_walkthrough_seen') === 'true' } catch { /* treat as unseen */ }

      try {
        const res = await fetch('/api/individual/walkthrough')
        if (res.ok) {
          const data = await res.json()
          productSeen = productSeen || Boolean(data.productWalkthroughSeen)
          pwaSeen = pwaSeen || Boolean(data.pwaWalkthroughSeen)
        }
      } catch { /* network failure — fall back to local flags only */ }

      if (cancelled || productSeen || !entitlementActive) return

      if (pwaSeen) {
        start()
      } else {
        // The PWA walkthrough is about to show (or already showing) for this
        // same first visit — wait for it to close instead of overlapping.
        window.addEventListener('vytal:pwa-walkthrough-dismissed', () => { if (!cancelled) start() }, { once: true })
      }
    }
    checkEligibility()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitlementActive])

  useEffect(() => {
    const onReplay = () => start()
    window.addEventListener('vytal:replay-product-walkthrough', onReplay)
    return () => window.removeEventListener('vytal:replay-product-walkthrough', onReplay)
  }, [start])

  return (
    <ProductTourContext.Provider value={{ active, start }}>
      {children}
      {active && (
        <ProductTourOverlay
          step={PRODUCT_TOUR_STEPS[stepIndex]}
          stepIndex={stepIndex}
          total={PRODUCT_TOUR_STEPS.length}
          onNext={next}
          onBack={back}
          onSkip={skip}
        />
      )}
    </ProductTourContext.Provider>
  )
}
