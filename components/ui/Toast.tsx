'use client'

import { Toaster } from 'react-hot-toast'

export default function ToastProvider() {
  return (
    <Toaster
      position="bottom-right"
      gutter={12}
      toastOptions={{
        duration: 4000,
        style: {
          background: '#111111',
          color: '#ffffff',
          border: '1px solid #1a1a1a',
          borderRadius: '12px',
          fontSize: '14px',
          padding: '14px 18px',
          boxShadow: '0 0 30px rgba(0,0,0,0.5)',
        },
        success: {
          iconTheme: { primary: '#C9A84C', secondary: '#000' },
          style: {
            background: '#111111',
            border: '1px solid rgba(201,168,76,0.3)',
          },
        },
        error: {
          iconTheme: { primary: '#ef4444', secondary: '#000' },
          style: {
            background: '#111111',
            border: '1px solid rgba(239,68,68,0.3)',
          },
        },
      }}
    />
  )
}
