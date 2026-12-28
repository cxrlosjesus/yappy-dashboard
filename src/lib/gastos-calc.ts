import type {
  CategoriaGasto, CategoriasManuales, EstadoCuenta, MovimientoBanco,
} from '@/types/gastos-banco'

// Cálculo puro del módulo Gastos. Sin React y sin I/O.

export const CATEGORIAS: Record<CategoriaGasto, { nombre: string; icono: string }> = {
  comida:         { nombre: 'Comida fuera',          icono: 'plato' },
  cafe:           { nombre: 'Café',                  icono: 'taza' },
  super:          { nombre: 'Súper',                 icono: 'carrito' },
  gasolina:       { nombre: 'Gasolina y transporte', icono: 'gasolina' },
  salidas:        { nombre: 'Salidas y viajes',      icono: 'pelicula' },
  compras:        { nombre: 'Tiendas',               icono: 'regalo' },
  farmacia:       { nombre: 'Farmacia',              icono: 'salud' },
  suscripciones:  { nombre: 'Suscripciones',         icono: 'pantalla' },
  juegos:         { nombre: 'Juegos',                icono: 'mando' },
  trabajo:        { nombre: 'Herramientas digitales', icono: 'laptop' },
  efectivo:       { nombre: 'Efectivo retirado',     icono: 'billete' },
  comisiones:     { nombre: 'Comisiones del banco',  icono: 'banco' },
  transferencias: { nombre: 'Transferencias a otros', icono: 'personas' },
  otros:          { nombre: 'Sin clasificar',        icono: 'caja' },
}

// Gana la primera regla que coincida, por eso el orden importa: "DURAN COFFEE"
// tiene que caer en café antes de que otra regla lo atrape.
const REGLAS: [RegExp, CategoriaGasto][] = [
  [/^Transferencia ·/i, 'transferencias'],
  [/^Cajero /i, 'efectivo'],
  [/COMISI[OÓ]N|MEMBRESIA|SEGURO (DE )?FRAUDE|ITBMS/i, 'comisiones'],
  [/ROBLOX|PLAYSTATION|NINTENDO|STEAM|XBOX/i, 'juegos'],
  [/ANTHROPIC|CLAUDE|OPENAI|VULTR|CLOUDFLARE|WASAPFLOW|VERCEL|GITHUB|NETLIFY|HOSTINGER/i, 'trabajo'],
  [/NETFLIX|YOUTUBE|GOOGLE ONE|SPOTIFY|DISNEY|HBO|PRIME VIDEO|APPLE\.COM/i, 'suscripciones'],
  [/FARMA|PHARMACY|ARROCHA/i, 'farmacia'],
  [/COFF?EE?|\bCAF[EÉ]\b|ROAST/i, 'cafe'],
  [/DELTA|TEXACO|TERPEL|\bPUMA\b|SERVITIGER|GASOLIN|COMBUSTIBLE|SONDA|UBER(?! ?EATS)|INDRIVE/i, 'gasolina'],
  [/CINE|BOWLING|AIRBNB|BOOKING|HOTEL|HOSTAL|TEATRO/i, 'salidas'],
  [/PEDIDOSYA|SUBWAY|FONDA|PANADERIA|\bREST\b|RESTAUR|CAFETERIA|MC ?DONALD|KFC|PIZZA|BURGER|POLLO|SUSHI|WENDY|DOMINO/i, 'comida'],
  [/SUPER|MACHETAZO|COOPERATIVA|^MRP |MR\.? PRECIO|^SM |\bREY\b|RIBA ?SMITH|MINI ?(SUPER|MARKET)/i, 'super'],
  [/DOLAR|MADISON|PICADILLY|\bSTORE\b|STEVENS|CONWAY|TITAN|NOVEY|DOIT|AMAZON|TEMU|SHEIN/i, 'compras'],
]

export function categoriaDe(comercio: string, manuales: CategoriasManuales = {}): CategoriaGasto {
  return manuales[comercio] ?? REGLAS.find(([r]) => r.test(comercio))?.[1] ?? 'otros'
}

export interface GrupoComercio { comercio: string; total: number; veces: number }
export interface GrupoCategoria {
  categoria: CategoriaGasto; total: number; veces: number; pct: number; comercios: GrupoComercio[]
}
export interface GastoDia { fecha: string; total: number; movimientos: MovimientoBanco[] }

export interface AnalisisGastos {
  total: number
  porDia: number
  dias: GastoDia[]
  categorias: GrupoCategoria[]
  compras:  { veces: number; mediana: number; chicas: number; totalChicas: number }
  efectivo: { veces: number; total: number; comision: number; vecesComision: number }
  recargas: { veces: number; total: number; mediana: number; devuelto: number }
  tresDias: { total: number; pct: number }
  ingresos: number
  diasEnCero: number   // días que cerraron con menos de $5
}

export const LIMITE_CHICA = 10
const SALDO_BAJO = 5

const suma = (ns: number[]) => Math.round(ns.reduce((s, n) => s + n, 0) * 100) / 100
const mediana = (ns: number[]) => {
  if (ns.length === 0) return 0
  const o = [...ns].sort((a, b) => a - b)
  const i = Math.floor(o.length / 2)
  return o.length % 2 ? o[i] : (o[i - 1] + o[i]) / 2
}

// Todos los días entre el primero y el último, también los que no tuvieron nada.
function rangoDias(desde: string, hasta: string): string[] {
  const dias: string[] = []
  const fin = Date.parse(hasta)
  for (let t = Date.parse(desde); t <= fin; t += 86400000) dias.push(new Date(t).toISOString().slice(0, 10))
  return dias
}

export function analizar(estado: EstadoCuenta, manuales: CategoriasManuales = {}): AnalisisGastos {
  const movs   = estado.movimientos
  const gastos = movs.filter(m => m.tipo === 'gasto')
  const total  = suma(gastos.map(m => -m.monto))

  const porCat = new Map<CategoriaGasto, MovimientoBanco[]>()
  for (const g of gastos) {
    const c = categoriaDe(g.comercio, manuales)
    porCat.set(c, [...(porCat.get(c) ?? []), g])
  }
  const categorias = [...porCat].map(([categoria, ms]) => {
    const porComercio = new Map<string, number[]>()
    for (const m of ms) porComercio.set(m.comercio, [...(porComercio.get(m.comercio) ?? []), -m.monto])
    const t = suma(ms.map(m => -m.monto))
    return {
      categoria, total: t, veces: ms.length, pct: total > 0 ? (t / total) * 100 : 0,
      comercios: [...porComercio]
        .map(([comercio, montos]) => ({ comercio, total: suma(montos), veces: montos.length }))
        .sort((a, b) => b.total - a.total),
    }
  }).sort((a, b) => b.total - a.total)

  const fechas = movs.map(m => m.fecha).sort()
  const dias = rangoDias(fechas[0], fechas[fechas.length - 1]).map(fecha => {
    const ms = gastos.filter(m => m.fecha === fecha)
    return { fecha, total: suma(ms.map(m => -m.monto)), movimientos: ms }
  })

  // Saldo con que cerró cada día; un día sin movimientos arrastra el anterior.
  let cierre = 0
  let diasEnCero = 0
  for (const { fecha } of dias) {
    const delDia = movs.filter(m => m.fecha === fecha)
    if (delDia.length > 0) cierre = delDia[delDia.length - 1].saldo
    if (cierre < SALDO_BAJO) diasEnCero++
  }

  const compras = gastos
    .filter(m => !['efectivo', 'comisiones', 'transferencias'].includes(categoriaDe(m.comercio, manuales)))
    .map(m => -m.monto)
  const chicas   = compras.filter(n => n < LIMITE_CHICA)
  const retiros  = gastos.filter(m => categoriaDe(m.comercio, manuales) === 'efectivo')
  const cajeros  = gastos.filter(m => m.comercio === 'Comisión por cajero ajeno')
  const recargas = movs.filter(m => m.tipo === 'traspaso' && m.monto > 0).map(m => m.monto)
  const top3     = suma(dias.map(d => d.total).sort((a, b) => b - a).slice(0, 3))

  return {
    total,
    porDia: total / dias.length,
    dias,
    categorias,
    compras:  { veces: compras.length, mediana: mediana(compras), chicas: chicas.length, totalChicas: suma(chicas) },
    efectivo: { veces: retiros.length, total: suma(retiros.map(m => -m.monto)), comision: suma(cajeros.map(m => -m.monto)), vecesComision: cajeros.length },
    recargas: {
      veces: recargas.length, total: suma(recargas), mediana: mediana(recargas),
      devuelto: suma(movs.filter(m => m.tipo === 'traspaso' && m.monto < 0).map(m => -m.monto)),
    },
    tresDias: { total: top3, pct: total > 0 ? (top3 / total) * 100 : 0 },
    ingresos: suma(movs.filter(m => m.tipo === 'ingreso').map(m => m.monto)),
    diasEnCero,
  }
}

// ── Almacenamiento ───────────────────────────────────────────────────────────

export const STORAGE_ESTADOS    = 'gastos_estados'
export const STORAGE_CATEGORIAS = 'gastos_categorias'

export function leerEstados(): EstadoCuenta[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_ESTADOS) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function leerCategorias(): CategoriasManuales {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_CATEGORIAS) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
