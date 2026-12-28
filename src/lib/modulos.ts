// Qué módulos del panel están encendidos.
//
// Apagar uno lo saca del nav y hace que su ruta redirija al inicio, pero el
// código se queda intacto: la página, el cliente y sus queries siguen en el
// repo. Volver a encenderlo es cambiar `activo: false` por `true` — nada más.
//
// Lo consultan: `middleware.ts` (bloquea la ruta), `app/page.tsx` (a dónde
// entra la app) y los headers de los clientes (qué enlaces pintar).

export interface Modulo {
  ruta: string
  nombre: string
  emoji: string
  activo: boolean
}

export const MODULOS: Modulo[] = [
  // ── Encendidos ──────────────────────────────────────────────────────────
  { ruta: '/recurrentes', nombre: 'Pagos fijos', emoji: '📋', activo: true },
  { ruta: '/deudas',      nombre: 'Deudas',      emoji: '💳', activo: true },
  { ruta: '/ahorros',     nombre: 'Ahorros',     emoji: '💰', activo: true },
  { ruta: '/mis-gastos',  nombre: 'Gastos',      emoji: '📊', activo: true },

  // ── Apagados (el código sigue ahí) ──────────────────────────────────────
  { ruta: '/dashboard',   nombre: 'Dashboard',   emoji: '🏠', activo: false },
  { ruta: '/movimientos', nombre: 'Movimientos', emoji: '🏦', activo: false },
  { ruta: '/analisis',    nombre: 'Análisis',    emoji: '📊', activo: false },
  { ruta: '/gastos',      nombre: 'Gastos',      emoji: '💸', activo: false },
  { ruta: '/compras',     nombre: 'Compras',     emoji: '🛒', activo: false },
  { ruta: '/finanzas',    nombre: 'Finanzas',    emoji: '📈', activo: false },
  { ruta: '/upload',      nombre: 'Subir banco', emoji: '📤', activo: false },
]

// A dónde entra la app y a dónde se redirige lo apagado: la pantalla de
// inicio, que lista los módulos encendidos.
export const INICIO = '/'

// Las rutas que no son módulos (`/login`, `/api/*`, `/`) no se tocan: pasan.
export function moduloActivo(ruta: string): boolean {
  const m = MODULOS.find(m => ruta === m.ruta || ruta.startsWith(m.ruta + '/'))
  return m ? m.activo : true
}

export const MODULOS_ACTIVOS = MODULOS.filter(m => m.activo)
