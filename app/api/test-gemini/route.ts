import { NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

export async function GET() {
  const key = process.env.GEMINI_API_KEY
  if (!key) return NextResponse.json({ error: 'GEMINI_API_KEY not set' }, { status: 500 })

  try {
    const genAI = new GoogleGenerativeAI(key)
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
    const result = await model.generateContent('Say "API key works" and nothing else.')
    const text = result.response.text()
    return NextResponse.json({ success: true, response: text, keyPrefix: key.slice(0, 6) })
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: err?.message || String(err),
      keyPrefix: key.slice(0, 6),
      status: err?.status,
    }, { status: 200 })
  }
}
