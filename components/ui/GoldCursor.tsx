'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

// Session 2 (performance pass) — this is a marketing-page visual flourish
// (custom cursor), but it was mounted unconditionally in the root layout,
// so its continuous requestAnimationFrame loop + global mousemove/
// mousedown/mouseup listeners ran underneath every product surface too
// (Gym owner/trainer dashboard, Gym member dashboard, Individual app,
// admin) — the most latency- and battery-sensitive, most-frequently-
// revisited pages, which get no value from a decorative cursor. Rather
// than route-grouping the whole app (a much larger, riskier change), this
// component now recognizes product routes itself and skips all listener/
// animation work there — every hook still runs on every render (rules of
// hooks), it's the WORK inside each effect that's skipped.
const PRODUCT_ROUTE_PREFIXES = ['/gym-dashboard', '/member-dashboard', '/individual/app', '/admin']

export default function GoldCursor() {
  const pathname = usePathname()
  const isProductRoute = PRODUCT_ROUTE_PREFIXES.some(p => pathname?.startsWith(p))

  const [pos, setPos] = useState({ x: -100, y: -100 })
  const [trail, setTrail] = useState({ x: -100, y: -100 })
  const [clicking, setClicking] = useState(false)
  const [hovering, setHovering] = useState(false)

  useEffect(() => {
    if (isProductRoute) return
    const isMobile = window.matchMedia('(pointer: coarse)').matches
    if (isMobile) return

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY })
    }

    const onDown = () => setClicking(true)
    const onUp = () => setClicking(false)

    const checkHover = (e: MouseEvent) => {
      const el = e.target as HTMLElement
      const isHoverable = el.closest('a, button, [role="button"], input, textarea, select, label, [data-cursor="pointer"]')
      setHovering(!!isHoverable)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mousemove', checkHover)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousemove', checkHover)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
    }
  }, [isProductRoute])

  useEffect(() => {
    if (isProductRoute) return
    let frame: number
    const animate = () => {
      setTrail(prev => ({
        x: prev.x + (pos.x - prev.x) * 0.15,
        y: prev.y + (pos.y - prev.y) * 0.15,
      }))
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [pos, isProductRoute])

  if (isProductRoute) return null

  return (
    <>
      <div
        className="fixed top-0 left-0 pointer-events-none z-[9999] mix-blend-difference"
        style={{
          transform: `translate(${pos.x - 4}px, ${pos.y - 4}px)`,
          width: clicking ? 6 : hovering ? 10 : 8,
          height: clicking ? 6 : hovering ? 10 : 8,
          background: '#3B82F6',
          borderRadius: '50%',
          transition: 'width 0.2s, height 0.2s',
        }}
      />
      <div
        className="fixed top-0 left-0 pointer-events-none z-[9998]"
        style={{
          transform: `translate(${trail.x - 16}px, ${trail.y - 16}px)`,
          width: hovering ? 40 : 32,
          height: hovering ? 40 : 32,
          border: `1.5px solid rgba(59,130,246,${clicking ? 0.8 : 0.4})`,
          borderRadius: '50%',
          transition: 'width 0.3s, height 0.3s, border-color 0.2s',
        }}
      />
    </>
  )
}
