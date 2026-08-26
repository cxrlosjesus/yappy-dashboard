import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')
  if (!code) return NextResponse.json({ error: 'No code' }, { status: 400 })

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: 'http://localhost:3000/api/auth/google-callback',
      grant_type: 'authorization_code',
    }),
  })
  const data = await res.json()

  if (!data.refresh_token) {
    return NextResponse.json({ error: 'No refresh_token', data }, { status: 400 })
  }

  return new NextResponse(`
    <html><body style="font-family:monospace;padding:40px;background:#f5f5f5">
      <h2 style="color:#1a7a4a">✓ Nuevo refresh token obtenido</h2>
      <p>Copia este valor y reemplázalo en <code>.env.local</code> como <code>GOOGLE_REFRESH_TOKEN</code>:</p>
      <div style="background:#fff;border:1px solid #ddd;border-radius:8px;padding:16px;word-break:break-all;font-size:13px">
        ${data.refresh_token}
      </div>
      <p style="color:#888;font-size:12px;margin-top:20px">Esta página no guarda nada — el token solo aparece aquí.</p>
    </body></html>
  `, { headers: { 'Content-Type': 'text/html' } })
}
