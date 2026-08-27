'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import type { Deuda } from '@/types/deudas'
import { resumenDeudas } from '@/lib/deudas-calc'

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Fila delgada dentro de la hoja del checklist. Las deudas ya aparecen como
// ítems arriba; esto solo da el contexto que el checklist no puede: cuánto
// debes en total y cuándo terminas. Recibe la lista por props para no volver
// a leer localStorage (ya lo hace PagosFijosClient).
export default function ResumenDeudas({ deudas }: { deudas: Deuda[] }) {
  const activas = useMemo(() => deudas.filter(d => d.saldo > 0), [deudas])
  const resumen = useMemo(() => resumenDeudas(activas), [activas])

  if (activas.length === 0) {
    return (
      <Link href="/deudas" style={{ textDecoration: 'none' }}>
        <div style={{
          padding: '14px 18px', borderTop: '1px solid #F1F2F4',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span style={{ fontSize: 13, color: '#8A9099' }}>💳  Agregar una deuda</span>
          <span style={{ fontSize: 12, color: '#CDD1D7' }}>→</span>
        </div>
      </Link>
    )
  }

  const libre = resumen.fechaLibertad
    ? `${MESES[resumen.fechaLibertad.getMonth()]} ${resumen.fechaLibertad.getFullYear()}`
    : '—'

  return (
    <Link href="/deudas" style={{ textDecoration: 'none' }}>
      <div style={{
        padding: '11px 18px 13px', background: '#FAFBFC',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span style={{ fontSize: 11, color: '#8A9099' }}>
          Debes <b style={{ color: '#6B7078', fontWeight: 600 }}>{fmt(resumen.totalSaldo)}</b>
          {resumen.algunaSinFin && !resumen.fechaLibertad
            ? ' · ⚠️ una no baja'
            : <> · libre en <b style={{ color: '#6B7078', fontWeight: 600 }}>{libre}</b></>}
        </span>
        <span style={{ fontSize: 12, color: '#CDD1D7' }}>→</span>
      </div>
    </Link>
  )
}
