'use client'

import { useEffect, useRef } from 'react'

export default function LoginOrb() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId: number
    let t = 0

    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const particles: { x: number; y: number; r: number; speed: number; angle: number; dist: number }[] = []
    for (let i = 0; i < 120; i++) {
      const dist = 80 + Math.random() * 120
      particles.push({
        x: 0, y: 0,
        r: Math.random() * 2 + 0.5,
        speed: 0.003 + Math.random() * 0.005,
        angle: Math.random() * Math.PI * 2,
        dist,
      })
    }

    const draw = () => {
      if (!ctx || !canvas) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const cx = canvas.width / 2
      const cy = canvas.height / 2

      // Core glow
      const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, 160)
      grd.addColorStop(0, 'rgba(201,168,76,0.35)')
      grd.addColorStop(0.4, 'rgba(201,168,76,0.12)')
      grd.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.beginPath()
      ctx.arc(cx, cy, 160, 0, Math.PI * 2)
      ctx.fillStyle = grd
      ctx.fill()

      // Orb sphere
      const orbGrd = ctx.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, 90)
      orbGrd.addColorStop(0, 'rgba(232,201,122,0.9)')
      orbGrd.addColorStop(0.5, 'rgba(201,168,76,0.7)')
      orbGrd.addColorStop(1, 'rgba(120,90,20,0.3)')
      ctx.beginPath()
      ctx.arc(cx, cy, 90, 0, Math.PI * 2)
      ctx.fillStyle = orbGrd
      ctx.fill()

      // Rotating particles
      particles.forEach(p => {
        p.angle += p.speed
        p.x = cx + Math.cos(p.angle) * p.dist * (1 + 0.15 * Math.sin(t * 0.8 + p.angle))
        p.y = cy + Math.sin(p.angle) * p.dist * 0.55
        const alpha = 0.3 + 0.5 * Math.abs(Math.sin(p.angle))
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(201,168,76,${alpha})`
        ctx.fill()
      })

      t += 0.016
      animId = requestAnimationFrame(draw)
    }

    draw()
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}
