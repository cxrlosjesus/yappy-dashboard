import type { Deuda } from '@/types/deudas'
import { getAllocacion, DIAS_DEFAULT, type DiasQuincena } from '@/lib/quincenas'

// Proyección de pago de deudas: amortización mes a mes con interés compuesto
// mensual (tasa anual / 12). Si la tasa es 0 es una simple división.

const MAX_MESES = 600  // 50 años: tope de seguridad del bucle

export interface CuotaCronograma {
  mes: number
  fecha: Date
  pago: number
  interes: number
  capital: number
  saldo: number
}

export interface ProyeccionDeuda {
  meses: number
  fechaFin: Date | null
  totalIntereses: number
  totalAPagar: number
  ultimoPago: number
  interesPrimerMes: number
  nuncaTermina: boolean     // el abono no cubre ni los intereses
  cronograma: CuotaCronograma[]
}

function diasDelMes(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate()
}

// Fecha de la cuota n meses después de `base`, respetando el día de pago
// y sin desbordar a otro mes (31 en febrero → último día de febrero).
function fechaCuota(base: Date, offsetMeses: number, diaPago?: number): Date {
  const d = diaPago ?? base.getDate()
  const fecha = new Date(base.getFullYear(), base.getMonth() + offsetMeses, 1)
  fecha.setDate(Math.min(d, diasDelMes(fecha.getFullYear(), fecha.getMonth())))
  return fecha
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100
}

export function calcularProyeccion(
  saldoInicial: number,
  pagoMensual: number,
  tasaAnual = 0,
  opts: { desde?: Date; diaPago?: number; extra?: number } = {},
): ProyeccionDeuda {
  const desde = opts.desde ?? new Date()
  const diaPago = opts.diaPago
  const pago = pagoMensual + (opts.extra ?? 0)
  const r = (tasaAnual > 0 ? tasaAnual : 0) / 100 / 12
  const interesPrimerMes = redondear(saldoInicial * r)

  const base: ProyeccionDeuda = {
    meses: 0, fechaFin: null, totalIntereses: 0, totalAPagar: 0,
    ultimoPago: 0, interesPrimerMes, nuncaTermina: false, cronograma: [],
  }

  if (saldoInicial <= 0) return base
  if (pago <= 0 || (r > 0 && pago <= interesPrimerMes)) return { ...base, nuncaTermina: true }

  // Si hay día de pago y todavía no pasó este mes, la primera cuota es este mes.
  let offsetInicial = 1
  if (diaPago) {
    const esteMes = fechaCuota(desde, 0, diaPago)
    offsetInicial = esteMes.getTime() > desde.getTime() ? 0 : 1
  }

  const cronograma: CuotaCronograma[] = []
  let saldo = saldoInicial
  let totalIntereses = 0
  let totalAPagar = 0

  while (saldo > 0.005 && cronograma.length < MAX_MESES) {
    const interes = redondear(saldo * r)
    const cuota   = Math.min(pago, redondear(saldo + interes))
    const capital = redondear(cuota - interes)
    saldo = Math.max(redondear(saldo - capital), 0)
    totalIntereses += interes
    totalAPagar    += cuota
    cronograma.push({
      mes: cronograma.length + 1,
      fecha: fechaCuota(desde, offsetInicial + cronograma.length, diaPago),
      pago: cuota, interes, capital, saldo,
    })
  }

  const ultima = cronograma[cronograma.length - 1]
  return {
    meses: cronograma.length,
    fechaFin: ultima ? ultima.fecha : null,
    totalIntereses: redondear(totalIntereses),
    totalAPagar: redondear(totalAPagar),
    ultimoPago: ultima ? ultima.pago : 0,
    interesPrimerMes,
    nuncaTermina: false,
    cronograma,
  }
}

// `extra` es plata de más en cada cuota; `abonoUnico` es un pago de una sola vez
// que se descuenta del saldo antes de amortizar — para simular "¿y si abono $200
// de una?". Si el abono cubre todo el saldo la proyección sale vacía (0 meses).
export function proyectarDeuda(d: Deuda, extra = 0, desde?: Date, abonoUnico = 0): ProyeccionDeuda {
  const saldo = Math.max(redondear(d.saldo - abonoUnico), 0)
  return calcularProyeccion(saldo, d.pago_mensual, d.tasa_anual, {
    desde,
    ...(d.dia_pago ? { diaPago: d.dia_pago } : {}),
    extra,
  })
}

// ── Resumen de todas las deudas ────────────────────────────────────────────────

export interface ResumenDeudas {
  totalSaldo: number
  totalMensual: number
  totalOriginal: number
  totalPagado: number        // original − saldo (solo de las que tienen original)
  totalIntereses: number
  porcentajePagado: number
  mesesMax: number
  fechaLibertad: Date | null
  algunaSinFin: boolean
}

export function resumenDeudas(deudas: Deuda[], desde?: Date): ResumenDeudas {
  let totalSaldo = 0, totalMensual = 0, totalOriginal = 0, totalIntereses = 0
  let mesesMax = 0
  let fechaLibertad: Date | null = null
  let algunaSinFin = false

  for (const d of deudas) {
    totalSaldo   += d.saldo
    totalMensual += d.pago_mensual
    totalOriginal += d.monto_original && d.monto_original > 0 ? d.monto_original : d.saldo

    const p = proyectarDeuda(d, 0, desde)
    if (p.nuncaTermina) { algunaSinFin = true; continue }
    totalIntereses += p.totalIntereses
    if (p.meses > mesesMax) {
      mesesMax = p.meses
      fechaLibertad = p.fechaFin
    }
  }

  const totalPagado = Math.max(redondear(totalOriginal - totalSaldo), 0)
  return {
    totalSaldo: redondear(totalSaldo),
    totalMensual: redondear(totalMensual),
    totalOriginal: redondear(totalOriginal),
    totalPagado,
    totalIntereses: redondear(totalIntereses),
    porcentajePagado: totalOriginal > 0 ? (totalPagado / totalOriginal) * 100 : 0,
    mesesMax,
    fechaLibertad,
    algunaSinFin,
  }
}

// Orden sugerido para atacar las deudas con plata extra.
// 'avalancha' = mayor tasa primero (ahorra más intereses)
// 'bola_nieve' = menor saldo primero (victorias rápidas)
export function ordenarEstrategia(deudas: Deuda[], estrategia: 'avalancha' | 'bola_nieve'): Deuda[] {
  const copia = [...deudas]
  if (estrategia === 'avalancha') {
    copia.sort((a, b) => b.tasa_anual - a.tasa_anual || a.saldo - b.saldo)
  } else {
    copia.sort((a, b) => a.saldo - b.saldo)
  }
  return copia
}

// ── Aporte de las deudas al checklist quincenal ────────────────────────────────

const MESES_CORTOS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

function money(n: number): string {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export interface CuotaDeudaQuincena {
  id: string
  nombre: string
  emoji: string
  monto: number
  nota: string
}

// Cada deuda aporta la mitad de su cuota mensual por quincena. Si tiene dia_pago
// se usa el mismo prorrateo que las suscripciones, para que caiga en las dos
// quincenas previas al cobro. Las deudas saldadas no aparecen.
export function cuotasDeudasQuincena(
  deudas: Deuda[],
  quincenaDate: Date,
  hoy: Date = new Date(),
  dias: DiasQuincena = DIAS_DEFAULT,
): CuotaDeudaQuincena[] {
  const cuotas: CuotaDeudaQuincena[] = []

  for (const d of deudas) {
    if (d.saldo <= 0) continue

    // Una deuda quincenal se paga en las dos quincenas, así que aporta la
    // mitad del mes en cada una y no se prorratea por `dia_pago`: no hay un
    // cobro único que anticipar, ya cae en la quincena.
    const alloc = d.frecuencia === 'quincenal'
      ? { amount: d.pago_mensual / 2 }
      : d.dia_pago
        ? getAllocacion(d.dia_pago, d.pago_mensual, quincenaDate, dias)
        : { amount: d.pago_mensual / 2 }
    if (!alloc) continue

    // Nunca pedir más de lo que queda por pagar
    const monto = Math.min(alloc.amount, d.saldo)

    const proy = proyectarDeuda(d, 0, hoy)
    const cierre = proy.nuncaTermina
      ? '⚠️ no baja'
      : proy.fechaFin
        ? `libre ${MESES_CORTOS[proy.fechaFin.getMonth()]} ${proy.fechaFin.getFullYear()}`
        : ''

    cuotas.push({
      id: d.id,
      nombre: d.nombre,
      emoji: d.emoji,
      monto,
      nota: cierre ? `quedan ${money(d.saldo)} · ${cierre}` : `quedan ${money(d.saldo)}`,
    })
  }

  return cuotas
}
