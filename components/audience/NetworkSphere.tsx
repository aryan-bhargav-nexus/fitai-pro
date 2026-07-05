'use client'

import { useEffect, useRef } from 'react'

// An auto-rotating "AI network" sphere: nodes on a sphere, linked to their
// nearest neighbours with glowing lines that shift as it turns. Depth-shaded
// (near = bright cyan, far = deep blue). Pure canvas, non-interactive.
export default function NetworkSphere() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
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

    const N = 210
    const nodes: { x: number; y: number; z: number }[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const th = golden * i
      nodes.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r })
    }

    // Precompute edges once — each node links to its 3 nearest neighbours.
    const edges: [number, number][] = []
    const THRESH = 0.36
    for (let i = 0; i < N; i++) {
      const near: { j: number; d: number }[] = []
      for (let j = 0; j < N; j++) {
        if (i === j) continue
        const dx = nodes[i].x - nodes[j].x
        const dy = nodes[i].y - nodes[j].y
        const dz = nodes[i].z - nodes[j].z
        const d = dx * dx + dy * dy + dz * dz
        if (d < THRESH) near.push({ j, d })
      }
      near.sort((a, b) => a.d - b.d)
      for (let k = 0; k < Math.min(3, near.length); k++) {
        const j = near[k].j
        if (i < j) edges.push([i, j])
      }
    }

    // A couple of bright "pulse" nodes that travel the mesh.
    let pulse = 0

    let ry = 0
    const draw = () => {
      const w = canvas.width, h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2, cy = h / 2
      const R = Math.min(w, h) * 0.32
      const focal = R * 3
      ry += 0.0022
      pulse += 0.6
      const rx = Math.sin(ry * 0.5) * 0.3
      const cosY = Math.cos(ry), sinY = Math.sin(ry), cosX = Math.cos(rx), sinX = Math.sin(rx)

      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.85)
      glow.addColorStop(0, 'rgba(34,211,238,0.10)')
      glow.addColorStop(0.5, 'rgba(59,130,246,0.05)')
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.85, 0, Math.PI * 2)
      ctx.fill()

      const P = nodes.map(p => {
        const x1 = p.x * cosY - p.z * sinY
        const z1 = p.x * sinY + p.z * cosY
        const y2 = p.y * cosX - z1 * sinX
        const z2 = p.y * sinX + z1 * cosX
        const s = focal / (focal + z2 * R)
        return { sx: cx + x1 * R * s, sy: cy + y2 * R * s, z: z2, s }
      })

      // Edges (behind nodes)
      for (const [a, b] of edges) {
        const pa = P[a], pb = P[b]
        const depth = ((pa.z + pb.z) / 2 + 1) / 2
        const alpha = 0.03 + depth * 0.22
        ctx.beginPath()
        ctx.moveTo(pa.sx, pa.sy)
        ctx.lineTo(pb.sx, pb.sy)
        ctx.strokeStyle = `rgba(59,130,246,${alpha})`
        ctx.lineWidth = Math.max(0.4, 0.7 * dpr * ((pa.s + pb.s) / 2))
        ctx.stroke()
      }

      // Nodes (draw far → near)
      const order = P.map((p, i) => ({ p, i })).sort((a, b) => a.p.z - b.p.z)
      for (const { p, i } of order) {
        const depth = (p.z + 1) / 2
        const isPulse = (i % 37 === Math.floor(pulse) % 37)
        const size = (0.6 + depth * 2.2) * dpr * p.s * (isPulse ? 2.1 : 1)
        const alpha = isPulse ? 0.95 : 0.2 + depth * 0.7
        const rC = Math.round(59 + depth * (34 - 59))
        const gC = Math.round(130 + depth * (211 - 130))
        const bC = Math.round(246 + depth * (238 - 246))
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, Math.max(0.4, size), 0, Math.PI * 2)
        ctx.fillStyle = isPulse ? `rgba(150,230,255,${alpha})` : `rgba(${rC},${gC},${bC},${alpha})`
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
      <canvas ref={ref} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}
