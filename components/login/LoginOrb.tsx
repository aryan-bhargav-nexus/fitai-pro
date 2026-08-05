'use client'

import { useEffect, useRef } from 'react'

// A slowly rotating 3D sphere of points with real depth cueing — points nearer
// the camera are larger and brighter; points behind fade to deep blue. Single
// blue accent throughout (no secondary hue), per the brand kit's "cyan must
// be minimal" rule. Renders on a 2D canvas (no dependencies) but reads as a
// premium 3D globe.
export default function LoginOrb() {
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

    // Evenly distribute points on a unit sphere (Fibonacci lattice).
    const N = 540
    const base: { x: number; y: number; z: number }[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = golden * i
      base.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r })
    }

    // A few free-floating dust motes for parallax depth.
    const dust = Array.from({ length: 40 }, () => ({
      a: Math.random() * Math.PI * 2,
      d: 1.25 + Math.random() * 0.7,
      s: 0.0006 + Math.random() * 0.0011,
      yr: (Math.random() - 0.5) * 1.4,
    }))

    let ry = 0
    const draw = () => {
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const R = Math.min(w, h) * 0.36
      const focal = R * 2.8

      ry += 0.0030
      const rx = Math.sin(ry * 0.35) * 0.32
      const cosY = Math.cos(ry), sinY = Math.sin(ry)
      const cosX = Math.cos(rx), sinX = Math.sin(rx)

      // Soft ambient glow behind the sphere.
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.7)
      glow.addColorStop(0, 'rgba(96,165,250,0.10)')
      glow.addColorStop(0.45, 'rgba(59,130,246,0.05)')
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.7, 0, Math.PI * 2)
      ctx.fill()

      // Project + depth-sort the sphere points (draw far → near).
      const proj = base.map(p => {
        const x1 = p.x * cosY - p.z * sinY
        const z1 = p.x * sinY + p.z * cosY
        const y2 = p.y * cosX - z1 * sinX
        const z2 = p.y * sinX + z1 * cosX
        const scale = focal / (focal + z2 * R)
        return { sx: cx + x1 * R * scale, sy: cy + y2 * R * scale, z: z2, scale }
      }).sort((a, b) => a.z - b.z)

      for (const p of proj) {
        const depth = (p.z + 1) / 2 // 0 = far, 1 = near
        const size = (0.5 + depth * 2.0) * dpr * p.scale
        const alpha = 0.12 + depth * 0.72
        // Deep-blue (far) → lighter blue (near) — single accent hue, varying only in tint.
        const rC = Math.round(59 + depth * (96 - 59))
        const gC = Math.round(130 + depth * (165 - 130))
        const bC = 246
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, Math.max(0.3, size), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${rC},${gC},${bC},${alpha})`
        ctx.fill()
      }

      // Parallax dust.
      for (const m of dust) {
        m.a += m.s
        const x1 = Math.cos(m.a) * m.d
        const z1 = Math.sin(m.a) * m.d
        const x = x1 * cosY - z1 * sinY
        const z = x1 * sinY + z1 * cosY
        const scale = focal / (focal + z * R)
        const sx = cx + x * R * scale
        const sy = cy + (m.yr) * R * 0.5 * scale
        const depth = (z + 1) / 2
        ctx.beginPath()
        ctx.arc(sx, sy, Math.max(0.4, 1.1 * dpr * scale), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(147,197,253,${0.08 + depth * 0.22})`
        ctx.fill()
      }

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
