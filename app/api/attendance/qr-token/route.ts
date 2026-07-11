import { NextResponse } from 'next/server'

// QR check-in has been retired. Members now request a check-in and gym staff
// approve it from their dashboard. This endpoint is kept only to return a clear
// "gone" response for any old clients still calling it.
export async function POST() {
  return NextResponse.json(
    { error: 'QR check-in has been retired. Members now request check-ins for staff approval.' },
    { status: 410 },
  )
}

export async function GET() {
  return NextResponse.json({ error: 'QR check-in has been retired.' }, { status: 410 })
}
