import { NextResponse } from 'next/server'

// Herramienta de desarrollo: nunca debe prerenderizarse en el build.
export const dynamic = 'force-dynamic'

async function getAccessToken(): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id:     process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type:    'refresh_token',
    }),
  })
  const data = await res.json()
  if (!data.access_token) throw new Error(`OAuth error: ${JSON.stringify(data)}`)
  return data.access_token
}

function decodeBase64(data: string): string {
  return Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8')
}

function extractBody(payload: any): string {
  if (payload.body?.data) return decodeBase64(payload.body.data)
  if (payload.parts) {
    for (const part of payload.parts) {
      const text = extractBody(part)
      if (text) return text
    }
  }
  return ''
}

export async function GET() {
  const accessToken = await getAccessToken()

  const query = encodeURIComponent('IMPORTADORA RICAMAR factura electronica')
  const searchRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  const { messages = [] } = await searchRes.json()
  if (!messages.length) return NextResponse.json({ error: 'No messages found' })

  const fullRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messages[0].id}?format=full`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  const fullData = await fullRes.json()
  const body = extractBody(fullData.payload)

  const urlMatch = body.match(/https:\/\/dgi-fep\.mef\.gob\.pa\/Consultas\/FacturasPorQR[^"'\s<>]+/)
  const dgiUrl = urlMatch ? urlMatch[0].replace(/&amp;/g, '&') : null

  if (!dgiUrl) return NextResponse.json({ error: 'No DGI URL found', bodySnippet: body.slice(0, 500) })

  const dgiRes = await fetch(dgiUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0' },
  })
  const html = await dgiRes.text()

  return new NextResponse(html, { headers: { 'Content-Type': 'text/html' } })
}
