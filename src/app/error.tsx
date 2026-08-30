'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { C } from '@/lib/colores'
import { Icono } from '@/app/_components/Iconos'

// Red de seguridad de cualquier página: si el render del servidor revienta
// (Notion caído, un token vencido), sale esto en vez de la pantalla cruda de
// Next con el stack. `reset` reintenta el render sin recargar la app entera.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div style={{
      minHeight: '100dvh', background: C.canvas,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        width: '100%', maxWidth: 360, background: C.hoja, borderRadius: 20,
        padding: '30px 24px', textAlign: 'center',
        boxShadow: '0 2px 20px rgba(10,16,36,0.08)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', color: C.chevron, marginBottom: 16 }}>
          <Icono nombre="lluvia" size={34} trazo={1.4} />
        </div>

        <div style={{ fontSize: 17, fontWeight: 800, color: C.ink1 }}>
          Esta pantalla no cargó
        </div>
        <div style={{ fontSize: 13, color: C.ink3, marginTop: 8, lineHeight: 1.55 }}>
          Suele ser algo de afuera que no respondió. Tus pagos, deudas y ahorros
          están guardados en este dispositivo y no se tocaron.
        </div>

        <button
          onClick={reset}
          style={{
            width: '100%', marginTop: 22, padding: '13px', borderRadius: 12,
            border: 'none', background: C.acento, color: C.onDark,
            fontSize: 14, fontWeight: 700, cursor: 'pointer',
          }}
        >
          Reintentar
        </button>

        <Link
          href="/"
          style={{
            display: 'block', marginTop: 10, padding: '11px',
            fontSize: 13, fontWeight: 600, color: C.ink2, textDecoration: 'none',
          }}
        >
          Ir al inicio
        </Link>

        {error.digest && (
          <div style={{ fontSize: 10, color: C.chevron, marginTop: 14 }}>
            ref {error.digest}
          </div>
        )}
      </div>
    </div>
  )
}
