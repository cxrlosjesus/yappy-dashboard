import { unzipSync, strFromU8 } from 'fflate'
import type { EstadoCuenta, MovimientoBanco, TipoMovimiento } from '@/types/gastos-banco'

// Lee el Excel "Estado de cuenta" de Banco General en el navegador.
// Un .xlsx es un zip con XML adentro; para una sola hoja de cinco columnas basta
// con descomprimirlo y leer las celdas, sin cargar una librería de Excel entera.

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

export class ErrorEstadoCuenta extends Error {}

function textoXml(s: string): string {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
}

// Una celda puede traer su texto partido en varios <t> (texto enriquecido).
function unirTextos(xml: string): string {
  return textoXml([...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''))
}

function leerFilas(datos: Uint8Array): Record<string, string>[] {
  let zip: Record<string, Uint8Array>
  try {
    zip = unzipSync(datos)
  } catch {
    throw new ErrorEstadoCuenta('Ese archivo no es un Excel (.xlsx) válido.')
  }
  const hoja = Object.keys(zip).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0]
  if (!hoja) throw new ErrorEstadoCuenta('El Excel no tiene ninguna hoja.')

  const compartidas = zip['xl/sharedStrings.xml']
    ? [...strFromU8(zip['xl/sharedStrings.xml']).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => unirTextos(m[1]))
    : []

  return [...strFromU8(zip[hoja]).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(fila => {
    const celdas: Record<string, string> = {}
    for (const m of fila[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = m[1].match(/\br="([A-Z]+)\d+"/)?.[1]
      if (!col) continue
      const tipo  = m[1].match(/\bt="(\w+)"/)?.[1]
      const valor = m[2]?.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1]
      celdas[col] = (tipo === 's' ? compartidas[Number(valor)] ?? ''
        : valor !== undefined ? textoXml(valor)
        : unirTextos(m[2] ?? '')).trim()
    }
    return celdas
  })
}

function leerFecha(v: string): string | null {
  const iso = v.match(/^(\d{4}-\d{2}-\d{2})/)
  if (iso) return iso[1]
  const dmy = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  // Número de serie de Excel: días desde el 30 de diciembre de 1899.
  const n = Number(v)
  if (n > 20000 && n < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000).toISOString().slice(0, 10)
  }
  return null
}

function leerMonto(v: string): number {
  return Math.round(parseFloat(v.replace(/[$,\s]/g, '')) * 100) / 100
}

// Limpia la descripción y, de paso, bota lo sensible: ni el número de tarjeta
// ni el de cuenta ni el nombre del titular llegan a guardarse.
export function interpretar(desc: string, monto: number): { comercio: string; tipo: TipoMovimiento } {
  const d = desc.replace(/\s+/g, ' ').trim()
  const u = d.toUpperCase()

  if (u.includes('TRANSFERENCIA')) {
    if (u.includes('ENTRE CUENTAS')) return { comercio: 'Entre tus cuentas', tipo: 'traspaso' }
    const quien = d.replace(/^.*?TRANSFERENCIA\s+(?:DE|A)\s+/i, '').replace(/\d{6,}/g, '').trim()
    return { comercio: `Transferencia · ${quien || 'sin nombre'}`, tipo: monto < 0 ? 'gasto' : 'ingreso' }
  }
  if (u.startsWith('CARGO-ATM')) return { comercio: 'Comisión por cajero ajeno', tipo: 'gasto' }
  if (u.startsWith('ATM-')) {
    const cajero = d.replace(/^ATM-/i, '').split('>')[0].replace(/,?\s*S\.A\..*$/i, '').trim()
    return { comercio: `Cajero ${cajero}`, tipo: 'gasto' }
  }
  const comercio = d
    .replace(/-?\d{4}-\d{2}XX-XXXX-\d{4}$/i, '')
    .replace(/^GOOGLE (?=\S)/i, 'Google ')
    .replace(/^AIRBNB\b.*$/i, 'AIRBNB')
    .replace(/^Google GOOGLE ONE.*$/i, 'Google One')
    .trim()
  return { comercio, tipo: monto < 0 ? 'gasto' : 'ingreso' }
}

export function parseEstadoCuenta(datos: Uint8Array): EstadoCuenta {
  const filas = leerFilas(datos)
  const iCab = filas.findIndex(f => {
    const v = Object.values(f).map(x => x.toLowerCase())
    return v.includes('fecha') && v.includes('monto') && v.some(x => x.startsWith('descripci'))
  })
  if (iCab < 0) {
    throw new ErrorEstadoCuenta('No encontré las columnas Fecha, Descripción y Monto. ¿Es el estado de cuenta en Excel de Banco General?')
  }
  const col = (inicio: string) =>
    Object.entries(filas[iCab]).find(([, v]) => v.toLowerCase().startsWith(inicio))?.[0] ?? ''
  const [cF, cD, cM, cS] = [col('fecha'), col('descripci'), col('monto'), col('saldo')]

  const movimientos: MovimientoBanco[] = []
  for (const f of filas.slice(iCab + 1)) {
    const fecha = leerFecha(f[cF] ?? '')
    const monto = leerMonto(f[cM] ?? '')
    if (!fecha || !Number.isFinite(monto)) continue
    const saldo = leerMonto(f[cS] ?? '')
    movimientos.push({ fecha, monto, saldo: Number.isFinite(saldo) ? saldo : 0, ...interpretar(f[cD] ?? '', monto) })
  }
  if (movimientos.length === 0) throw new ErrorEstadoCuenta('El archivo no trae movimientos.')

  const cuadra = movimientos.every((m, i) =>
    i === 0 || Math.abs(movimientos[i - 1].saldo + m.monto - m.saldo) < 0.011)

  // El mes sale del título: el corte del banco incluye el día 1 del mes siguiente,
  // así que agrupar por fecha partiría un mismo estado de cuenta en dos.
  const titulo = filas.slice(0, iCab).flatMap(f => Object.values(f)).join(' ').toLowerCase()
  const t = titulo.match(new RegExp(`(${MESES.join('|')})\\s+(?:de\\s+)?(\\d{4})`))
  const periodo = t
    ? `${t[2]}-${String(MESES.indexOf(t[1]) + 1).padStart(2, '0')}`
    : movimientos[Math.floor(movimientos.length / 2)].fecha.slice(0, 7)

  return { periodo, cuadra, movimientos }
}
