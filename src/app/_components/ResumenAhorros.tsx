'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import type { CuentaAhorro } from '@/types/ahorros'
import { agruparPorBanco, resumenAhorros } from '@/lib/ahorros-calc'
import { C, CIFRAS } from '@/lib/colores'
import { Icono } from './Iconos'

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Fila dentro de la hoja del checklist, justo debajo de la sección Ahorro:
// dice cuánto llevas en cada banco, que es lo que el checklist no puede decir.
export default function ResumenAhorros({ cuentas }: { cuentas: CuentaAhorro[] }) {
  const resumen = useMemo(() => resumenAhorros(cuentas), [cuentas])
  const grupos  = useMemo(() => agruparPorBanco(cuentas), [cuentas])

  if (cuentas.length === 0) {
    return (
      <Link href="/ahorros" style={{ textDecoration: 'none' }}>
        <div style={{
          padding: '14px 18px', borderTop: `1px solid ${C.linea}`,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span style={{ fontSize: 13, color: C.ink3, display: 'flex', alignItems: 'center', gap: 8 }}><Icono nombre="banco" size={17} /> Agregar una cuenta de ahorro</span>
          <span style={{ color: C.chevron, display: 'flex' }}><Icono nombre="chevron" size={14} /></span>
        </div>
      </Link>
    )
  }

  return (
    <Link href="/ahorros" style={{ textDecoration: 'none' }}>
      <div style={{ padding: '11px 18px 13px', background: C.canvas }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: C.ink3 }}>
            Ahorrado <b style={{ color: C.ink2, fontWeight: 600, ...CIFRAS }}>{fmt(resumen.totalSaldo)}</b>
            {resumen.totalMeta > 0 && <> · {resumen.porcentaje.toFixed(0)}% de la meta</>}
          </span>
          <span style={{ color: C.chevron, display: 'flex' }}><Icono nombre="chevron" size={14} /></span>
        </div>

        {/* Desglose por banco */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {grupos.map(g => (
            <div key={g.banco} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 11, color: C.ink3 }}>{g.banco}</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: C.ink2, ...CIFRAS }}>{fmt(g.saldo)}</span>
            </div>
          ))}
        </div>
      </div>
    </Link>
  )
}
