import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { moduloActivo, INICIO, MODULOS_ACTIVOS } from '@/lib/modulos'

// Rutas públicas de siempre: el login y los endpoints que traen su propia
// verificación por header (`x-sync-secret`, `Authorization: Bearer`).
const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/sync', '/api/gmail-sync']

// Coincidencia exacta o con `/` de por medio, NO por prefijo suelto: con
// `startsWith` a secas, `/api/sync` dejaba públicos también `/api/sync-now` y
// `/api/sync-supermercado`, que no verifican nada por su cuenta y disparan una
// lectura de Gmail y una escritura en Notion.
function esPublica(pathname: string): boolean {
  return PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p + '/'))
}

// Los módulos encendidos se abren SIN contraseña: no guardan nada en el
// servidor, todo vive en el localStorage de cada navegador, así que cada quien
// ve lo suyo y no hay nada de nadie que proteger detrás de una clave.
//
// Ojo con el alcance: esto abre PÁGINAS, nunca `/api/*`. Hay endpoints que no
// validan nada por su cuenta (`/api/transactions`, `/api/sync-now`,
// `/api/upload-movimientos`, `/api/chat-pagos`…) y dependen 100% del
// middleware; si alguno se colara aquí quedaría abierto de par en par.
const PAGINAS_ABIERTAS = new Set<string>([INICIO, ...MODULOS_ACTIVOS.map(m => m.ruta)])

function esPaginaAbierta(pathname: string): boolean {
  if (pathname.startsWith('/api/')) return false
  return PAGINAS_ABIERTAS.has(pathname)
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (esPublica(pathname)) {
    return NextResponse.next()
  }

  // Módulo apagado: su página sigue en el repo pero no se sirve. Va antes de
  // la sesión para que no mande a login por algo que ni siquiera está activo.
  if (!pathname.startsWith('/api/') && !moduloActivo(pathname)) {
    return NextResponse.redirect(new URL(INICIO, request.url))
  }

  if (esPaginaAbierta(pathname)) {
    return NextResponse.next()
  }

  const session = request.cookies.get('session')?.value
  const secret = process.env.AUTH_SECRET

  if (!session || session !== secret) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.json|icons).*)'],
}
