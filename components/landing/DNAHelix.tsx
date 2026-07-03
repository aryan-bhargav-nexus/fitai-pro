'use client'

import { useEffect, useRef } from 'react'

export default function DNAHelix() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId: number
    let t = 0
    let mouseX = -9999
    let mouseY = -9999

    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const onMouse = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouseX = e.clientX - rect.left
      mouseY = e.clientY - rect.top
    }
    window.addEventListener('mousemove', onMouse, { passive: true })

    // Generate particles along two helix strands + rungs
    type Particle = {
      baseX: number
      baseY: number
      x: number
      y: number
      r: number
      alpha: number
      gold: string
      depth: number // -1 to 1, for z-depth fade
    }

    const particles: Particle[] = []
    const STRAND_COUNT = 180
    const RUNG_COUNT = 28

    const goldPalette = ['#3B82F6', '#22D3EE', '#A07830', '#D4A84B', '#F0D070']

    // Build strands
    for (let i = 0; i < STRAND_COUNT; i++) {
      for (let strand = 0; strand < 2; strand++) {
        const offset = strand === 0 ? 0 : Math.PI
        particles.push({
          baseX: 0, baseY: (i / STRAND_COUNT),
          x: 0, y: 0,
          r: Math.random() * 1.5 + 0.8,
          alpha: 0.6 + Math.random() * 0.4,
          gold: goldPalette[Math.floor(Math.random() * goldPalette.length)],
          depth: 0,
        })
        void offset // used in draw
      }
    }

    // Build rungs
    for (let i = 0; i < RUNG_COUNT; i++) {
      for (let j = 0; j < 5; j++) {
        particles.push({
          baseX: 0, baseY: (i / RUNG_COUNT),
          x: 0, y: 0,
          r: Math.random() * 0.8 + 0.3,
          alpha: 0.35 + Math.random() * 0.25,
          gold: '#3B82F6',
          depth: 0,
        })
      }
    }

    const draw = () => {
      if (!ctx || !canvas) return
      const W = canvas.width
      const H = canvas.height

      ctx.clearRect(0, 0, W, H)

      const cx = W / 2
      const helixW = Math.min(W * 0.18, 80)
      const helixH = H * 0.88

      const drawList: { x: number; y: number; r: number; alpha: number; gold: string; depth: number }[] = []

      // Strands
      for (let i = 0; i < STRAND_COUNT; i++) {
        const fy = i / STRAND_COUNT
        const py = H * 0.06 + fy * helixH
        const phase = fy * Math.PI * 14 + t

        for (let strand = 0; strand < 2; strand++) {
          const offset = strand === 0 ? 0 : Math.PI
          const angle = phase + offset
          const depth = Math.sin(angle)
          const px = cx + Math.cos(angle) * helixW

          // Mouse repulsion
          const dx = px - mouseX
          const dy = py - mouseY
          const dist = Math.sqrt(dx * dx + dy * dy)
          let fx = px, fy2 = py
          if (dist < 80) {
            const force = (80 - dist) / 80
            fx += (dx / dist) * force * 25
            fy2 += (dy / dist) * force * 25
          }

          const idx = i * 2 + strand
          const p = particles[idx]
          p.x = fx
          p.y = fy2
          p.depth = depth

          drawList.push({
            x: fx, y: fy2,
            r: p.r * (0.7 + 0.5 * (depth + 1) * 0.5),
            alpha: p.alpha * (0.4 + 0.6 * (depth + 1) * 0.5),
            gold: p.gold,
            depth,
          })
        }
      }

      // Rungs
      const rungStart = STRAND_COUNT * 2
      for (let i = 0; i < RUNG_COUNT; i++) {
        const fy = i / RUNG_COUNT
        const py = H * 0.06 + fy * helixH
        const phase = fy * Math.PI * 14 + t

        const depth = Math.sin(phase)
        const x1 = cx + Math.cos(phase) * helixW
        const x2 = cx + Math.cos(phase + Math.PI) * helixW

        for (let j = 0; j < 5; j++) {
          const frac = j / 4
          const rx = x1 + (x2 - x1) * frac

          // Mouse repulsion
          const dx = rx - mouseX
          const dy = py - mouseY
          const dist = Math.sqrt(dx * dx + dy * dy)
          let frx = rx, fry = py
          if (dist < 60) {
            const force = (60 - dist) / 60
            frx += (dx / dist) * force * 15
            fry += (dy / dist) * force * 15
          }

          const p = particles[rungStart + i * 5 + j]
          p.x = frx
          p.y = fry
          p.depth = depth

          drawList.push({
            x: frx, y: fry,
            r: p.r,
            alpha: p.alpha * (0.3 + 0.4 * (depth + 1) * 0.5),
            gold: p.gold,
            depth,
          })
        }
      }

      // Sort by depth for pseudo-3D
      drawList.sort((a, b) => a.depth - b.depth)

      for (const d of drawList) {
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fillStyle = d.gold
        ctx.globalAlpha = d.alpha
        ctx.fill()
      }
      ctx.globalAlpha = 1

      t += 0.012
      animId = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMouse)
    }
  }, [])

  return (
    <div className="absolute inset-0 w-full h-full">
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}
