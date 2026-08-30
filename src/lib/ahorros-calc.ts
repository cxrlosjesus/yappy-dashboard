import type { CuentaAhorro } from '@/types/ahorros'
import { avanzarQuincenas, DIAS_DEFAULT, type DiasQuincena } from '@/lib/quincenas'

// Proyección de una cuenta de ahorro: cuántas quincenas faltan para la meta
// aportando lo mismo cada vez. Es el espejo de deudas-calc, pero sumando.

const MAX_QUINCENAS = 1200   // 50 años: tope de seguridad

export interface ProyeccionAhorro {
  faltante: number
  porcentaje: number
  alcanzada: boolean
  sinMeta: boolean
  quincenas: number
  fechaMeta: Date | null
  nuncaLlega: boolean   // hay meta pendiente pero no aporta nada
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100
}

export function proyectarAhorro(c: CuentaAhorro, desde: Date = new Date(), dias: DiasQuincena = DIAS_DEFAULT): ProyeccionAhorro {
  const base: ProyeccionAhorro = {
    faltante: 0, porcentaje: 0, alcanzada: false, sinMeta: true,
    quincenas: 0, fechaMeta: null, nuncaLlega: false,
  }

  if (!c.meta || c.meta <= 0) {
    return { ...base, porcentaje: 100 }
  }

  const faltante = redondear(Math.max(c.meta - c.saldo, 0))
  const porcentaje = Math.min((c.saldo / c.meta) * 100, 100)

  if (faltante <= 0) {
    return { ...base, sinMeta: false, alcanzada: true, porcentaje: 100 }
  }
  if (c.aporte_quincenal <= 0) {
    return { ...base, sinMeta: false, faltante, porcentaje, nuncaLlega: true }
  }

  const quincenas = Math.min(Math.ceil(faltante / c.aporte_quincenal), MAX_QUINCENAS)
  return {
    faltante,
    porcentaje,
    alcanzada: false,
    sinMeta: false,
    quincenas,
    fechaMeta: avanzarQuincenas(desde, quincenas, dias),
    nuncaLlega: false,
  }
}

// ── Agrupación por banco ───────────────────────────────────────────────────────

export interface GrupoBanco {
  banco: string
  cuentas: CuentaAhorro[]
  saldo: number
  meta: number
  aporteQuincenal: number
}

export function agruparPorBanco(cuentas: CuentaAhorro[]): GrupoBanco[] {
  const mapa = new Map<string, CuentaAhorro[]>()
  for (const c of cuentas) {
    const k = c.banco.trim() || 'Sin banco'
    if (!mapa.has(k)) mapa.set(k, [])
    mapa.get(k)!.push(c)
  }
  return [...mapa.entries()]
    .map(([banco, cs]) => ({
      banco,
      cuentas: cs,
      saldo: redondear(cs.reduce((s, c) => s + c.saldo, 0)),
      meta: redondear(cs.reduce((s, c) => s + (c.meta ?? 0), 0)),
      aporteQuincenal: redondear(cs.reduce((s, c) => s + c.aporte_quincenal, 0)),
    }))
    .sort((a, b) => b.saldo - a.saldo)
}

// ── Resumen global ─────────────────────────────────────────────────────────────

export interface ResumenAhorros {
  totalSaldo: number
  totalMeta: number
  totalAporteQuincenal: number
  porcentaje: number
  bancos: number
  cuentas: number
  quincenasMax: number
  fechaUltimaMeta: Date | null
  algunaSinAporte: boolean
}

export function resumenAhorros(cuentas: CuentaAhorro[], desde?: Date): ResumenAhorros {
  let totalSaldo = 0, totalMeta = 0, totalAporteQuincenal = 0
  let quincenasMax = 0
  let fechaUltimaMeta: Date | null = null
  let algunaSinAporte = false

  for (const c of cuentas) {
    totalSaldo += c.saldo
    totalMeta += c.meta ?? 0
    totalAporteQuincenal += c.aporte_quincenal

    const p = proyectarAhorro(c, desde)
    if (p.nuncaLlega) { algunaSinAporte = true; continue }
    if (p.quincenas > quincenasMax) {
      quincenasMax = p.quincenas
      fechaUltimaMeta = p.fechaMeta
    }
  }

  return {
    totalSaldo: redondear(totalSaldo),
    totalMeta: redondear(totalMeta),
    totalAporteQuincenal: redondear(totalAporteQuincenal),
    porcentaje: totalMeta > 0 ? Math.min((totalSaldo / totalMeta) * 100, 100) : 0,
    bancos: new Set(cuentas.map(c => c.banco.trim() || 'Sin banco')).size,
    cuentas: cuentas.length,
    quincenasMax,
    fechaUltimaMeta,
    algunaSinAporte,
  }
}
