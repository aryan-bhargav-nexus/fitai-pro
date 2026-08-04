import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const alt = 'Vytal — Member Intelligence for Gyms'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Minimal, code-generated branded OG image — no external asset needed.
// Prepared as the safe, low-effort Phase 1 resolution for the previously
// missing OG image (see the Phase 1 report's "OG Image Status"); a
// product-focused OG image (e.g. a Trainer Intelligence card recreation)
// is better suited to a later phase once that mockup exists.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0E0E10',
        }}
      >
        <div
          style={{
            fontSize: 104,
            fontWeight: 900,
            display: 'flex',
            color: '#3B82F6',
          }}
        >
          Vytal
        </div>
        <div style={{ fontSize: 32, color: '#A1A3AD', marginTop: 20, display: 'flex' }}>
          Member Intelligence for Gyms
        </div>
      </div>
    ),
    { ...size },
  )
}
