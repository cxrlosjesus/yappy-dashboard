import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { moduloActivo, INICIO } from '@/lib/modulos'

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/sync', '/api/gmail-sync']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Dejar pasar rutas públicas
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  const session = request.cookies.get('session')?.value
  const secret = process.env.AUTH_SECRET

  if (!session || session !== secret) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  // Módulo apagado en `lib/modulos.ts`: la página sigue en el repo pero no se
  // sirve. Las APIs no se tocan, para no romper las que sí usan los activos.
  if (!pathname.startsWith('/api/') && !moduloActivo(pathname)) {
    return NextResponse.redirect(new URL(INICIO, request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.json|icons).*)'],
}
