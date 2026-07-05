'use client'

import { useEffect, useRef } from 'react'

// A draggable 3D point-sphere. Auto-rotates, and the visitor can grab and spin
// it (with a little momentum). Pure canvas — no dependencies.
export default function InteractiveGlobe() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId = 0
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, canvas.offsetWidth) * dpr
      canvas.height = Math.max(1, canvas.offsetHeight) * dpr
    }
    resize()
    window.addEventListener('resize', resize)

    const N = 620
    const base: { x: number; y: number; z: number }[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = golden * i
      base.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r })
    }

    let ry = 0, rx = 0
    let vry = 0.003 // auto-spin speed
    let dragging = false
    let lastX = 0, lastY = 0

    const onDown = (e: PointerEvent) => {
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
      canvas.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      ry += dx * 0.006
      rx = Math.max(-1.2, Math.min(1.2, rx + dy * 0.006))
      vry = dx * 0.0007 // fling momentum
      lastX = e.clientX
      lastY = e.clientY
    }
    const onUp = () => { dragging = false }

    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)

    const draw = () => {
      const w = canvas.width, h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2, cy = h / 2
      const R = Math.min(w, h) * 0.34
      const focal = R * 2.8

      if (!dragging) {
        ry += vry
        vry += (0.003 - vry) * 0.03 // ease back to gentle auto-spin
        rx *= 0.98
      }

      const cosY = Math.cos(ry), sinY = Math.sin(ry)
      const cosX = Math.cos(rx), sinX = Math.sin(rx)

      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.7)
      glow.addColorStop(0, 'rgba(34,211,238,0.10)')
      glow.addColorStop(0.45, 'rgba(59,130,246,0.05)')
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.7, 0, Math.PI * 2)
      ctx.fill()

      const proj = base.map(p => {
        const x1 = p.x * cosY - p.z * sinY
        const z1 = p.x * sinY + p.z * cosY
        const y2 = p.y * cosX - z1 * sinX
        const z2 = p.y * sinX + z1 * cosX
        const s = focal / (focal + z2 * R)
        return { sx: cx + x1 * R * s, sy: cy + y2 * R * s, z: z2, s }
      }).sort((a, b) => a.z - b.z)

      for (const p of proj) {
        const depth = (p.z + 1) / 2
        const size = (0.5 + depth * 2.0) * dpr * p.s
        const alpha = 0.12 + depth * 0.72
        const rC = Math.round(59 + depth * (34 - 59))
        const gC = Math.round(130 + depth * (211 - 130))
        const bC = Math.round(246 + depth * (238 - 246))
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, Math.max(0.3, size), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${rC},${gC},${bC},${alpha})`
        ctx.fill()
      }

      animId = requestAnimationFrame(draw)
    }

    draw()
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' }} />
    </div>
  )
}
