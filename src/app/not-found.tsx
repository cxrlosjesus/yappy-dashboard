import Link from 'next/link'
import { C } from '@/lib/colores'
import { Icono } from '@/app/_components/Iconos'

export default function NotFound() {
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
          <Icono nombre="brujula" size={34} trazo={1.4} />
        </div>
        <div style={{ fontSize: 17, fontWeight: 800, color: C.ink1 }}>
          Aquí no hay nada
        </div>
        <div style={{ fontSize: 13, color: C.ink3, marginTop: 8, lineHeight: 1.55 }}>
          Esa dirección no existe o el módulo está apagado.
        </div>
        <Link
          href="/"
          style={{
            display: 'block', marginTop: 22, padding: '13px', borderRadius: 12,
            background: C.acento, color: C.onDark,
            fontSize: 14, fontWeight: 700, textDecoration: 'none',
          }}
        >
          Ir al inicio
        </Link>
      </div>
    </div>
  )
}
