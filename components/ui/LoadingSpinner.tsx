'use client'

interface LoadingSpinnerProps {
  size?: number
  className?: string
}

export default function LoadingSpinner({ size = 40, className = '' }: LoadingSpinnerProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={className}
      style={{ animation: 'spin 1.2s linear infinite' }}
    >
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes dash {
          0% { stroke-dasharray: 1, 100; stroke-dashoffset: 0; }
          50% { stroke-dasharray: 70, 100; stroke-dashoffset: -20; }
          100% { stroke-dasharray: 70, 100; stroke-dashoffset: -90; }
        }
      `}</style>
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        stroke="#1a1a1a"
        strokeWidth="3"
      />
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        stroke="url(#spinnerGrad)"
        strokeWidth="3"
        strokeLinecap="round"
        style={{ animation: 'dash 1.5s ease-in-out infinite', transformOrigin: 'center' }}
      />
      <defs>
        <linearGradient id="spinnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
    </svg>
  )
}
