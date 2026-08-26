'use client'

import Link from 'next/link'
import { useState, useEffect, useMemo } from 'react'
import type { Deuda } from '@/types/deudas'
import { resumenDeudas } from '@/lib/deudas-calc'

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
const STORAGE_DEUDAS = 'deudas_lista'

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Tarjeta compacta de deudas dentro de la vista de pagos fijos.
// Lee la misma lista de localStorage que /deudas y enlaza al detalle.
export default function ResumenDeudas() {
  const [deudas, setDeudas] = useState<Deuda[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DEUDAS)
      if (saved) {
        const lista: Deuda[] = JSON.parse(saved)
        setDeudas(lista.map(d => ({ ...d, abonos: d.abonos ?? [] })))
      }
    } catch {}
    setLoaded(true)
  }, [])

  const resumen = useMemo(() => resumenDeudas(deudas), [deudas])

  if (!loaded) return null

  // Sin deudas: invitación discreta
  if (deudas.length === 0) {
    return (
      <div style={{ padding: '4px 14px 0' }}>
        <Link href="/deudas" style={{ textDecoration: 'none' }}>
          <div style={{
            background: '#fff', borderRadius: 18, padding: '14px 16px',
            boxShadow: '0 1px 6px rgba(0,0,0,0.06)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20 }}>💳</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#111' }}>Deudas</div>
                <div style={{ fontSize: 11, color: '#aaa', marginTop: 1 }}>
                  Agrégalas y calcula cuándo terminas de pagar
                </div>
              </div>
            </div>
            <span style={{ fontSize: 13, color: '#ccc' }}>→</span>
          </div>
        </Link>
      </div>
    )
  }

  const fechaLibertad = resumen.fechaLibertad
    ? `${MESES[resumen.fechaLibertad.getMonth()]} ${resumen.fechaLibertad.getFullYear()}`
    : '—'

  return (
    <div style={{ padding: '4px 14px 0' }}>
      <Link href="/deudas" style={{ textDecoration: 'none' }}>
        <div style={{
          background: '#fff', borderRadius: 18, padding: '15px 16px',
          boxShadow: '0 1px 6px rgba(0,0,0,0.06)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#E53935', display: 'inline-block' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: '#333' }}>Deudas</span>
              <span style={{ fontSize: 10, color: '#aaa' }}>
                {deudas.length} activa{deudas.length > 1 ? 's' : ''}
              </span>
            </div>
            <span style={{ fontSize: 13, color: '#ccc' }}>→</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            {[
              { l: 'Debes', v: fmt(resumen.totalSaldo), c: '#E53935' },
              { l: 'Al mes', v: fmt(resumen.totalMensual), c: '#111' },
              { l: 'Libre en', v: resumen.algunaSinFin && !resumen.fechaLibertad ? '—' : fechaLibertad, c: '#1D9E75' },
            ].map(({ l, v, c }) => (
              <div key={l} style={{ background: '#F7F8FA', borderRadius: 12, padding: '9px 10px' }}>
                <div style={{ fontSize: 9, color: '#999', marginBottom: 3 }}>{l.toUpperCase()}</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: c }}>{v}</div>
              </div>
            ))}
          </div>

          {resumen.algunaSinFin && (
            <div style={{ fontSize: 10, color: '#DC2626', marginTop: 8 }}>
              ⚠️ Hay una deuda cuyo abono no cubre los intereses
            </div>
          )}

          <div style={{ fontSize: 10, color: '#bbb', marginTop: 8 }}>
            Equivale a {fmt(resumen.totalMensual / 2)} por quincena · no está incluido en el checklist de arriba
          </div>
        </div>
      </Link>
    </div>
  )
}
