'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import type { Deuda } from '@/types/deudas'
import type { CuentaAhorro } from '@/types/ahorros'
import { resumenDeudas } from '@/lib/deudas-calc'
import { getNextQuincena } from '@/lib/quincenas'
import { C, CIFRAS } from '@/lib/colores'
import { Icono } from './Iconos'

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Cada tarjeta trae su resumen ya resuelto: el módulo, qué decir debajo y
// qué número pintar a la derecha.
interface Tarjeta {
  ruta: string
  icono: string
  nombre: string
  sub: string
  valor: string
}

export default function InicioClient() {
  const [deudas, setDeudas]   = useState<Deuda[]>([])
  const [cuentas, setCuentas] = useState<CuentaAhorro[]>([])
  const [listo, setListo]     = useState(false)

  // localStorage solo existe en el cliente: leer después de montar evita que
  // el HTML del servidor y el del navegador salgan distintos.
  useEffect(() => {
    try {
      const d = localStorage.getItem('deudas_lista')
      if (d) setDeudas(JSON.parse(d))
    } catch {}
    try {
      const a = localStorage.getItem('cuentas_ahorro')
      if (a) setCuentas(JSON.parse(a))
    } catch {}
    setListo(true)
  }, [])

  const quincena  = getNextQuincena(new Date())
  const rDeudas   = resumenDeudas(deudas)
  const guardado  = cuentas.reduce((s, c) => s + c.saldo, 0)

  const tarjetas: Tarjeta[] = [
    {
      ruta: '/recurrentes',
      icono: 'lista',
      nombre: 'Pagos fijos',
      sub: `Quincena del ${quincena.getDate()} de ${MESES[quincena.getMonth()]}`,
      valor: '',
    },
    {
      ruta: '/deudas',
      icono: 'tarjeta',
      nombre: 'Deudas',
      sub: !listo ? ' ' : deudas.length === 0
        ? 'Sin deudas registradas'
        : `${deudas.length} ${deudas.length === 1 ? 'deuda' : 'deudas'} · cuota ${fmt(rDeudas.totalMensual)}/mes`,
      valor: !listo || deudas.length === 0 ? '' : fmt(rDeudas.totalSaldo),
    },
    {
      ruta: '/ahorros',
      icono: 'ahorro',
      nombre: 'Ahorros',
      sub: !listo ? ' ' : cuentas.length === 0
        ? 'Sin cuentas registradas'
        : `${cuentas.length} ${cuentas.length === 1 ? 'cuenta' : 'cuentas'}`,
      valor: !listo || cuentas.length === 0 ? '' : fmt(guardado),
    },
  ]

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', minHeight: '100vh', background: C.canvas }}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{
        background: C.canvas,
        color: C.ink1,
        padding: '56px 22px 24px',
      }}>
        <div style={{ fontSize: 12, color: C.inkHead }}>Mis finanzas</div>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.6, marginTop: 6 }}>
          ¿Qué vemos hoy?
        </div>
      </div>

      {/* ── Hoja con los tres módulos ──────────────────────────────────────── */}
      <div style={{
        background: C.hoja,
        margin: '0 14px',
        borderRadius: 20,
        overflow: 'hidden',
        border: `1px solid ${C.linea}`,
      }}>
        {tarjetas.map((t, i) => (
          <Link
            key={t.ruta}
            href={t.ruta}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '18px 18px',
              textDecoration: 'none',
              borderTop: i === 0 ? 'none' : `1px solid ${C.linea}`,
            }}
          >
            <div style={{
              width: 44, height: 44, borderRadius: 14, flexShrink: 0,
              background: C.relleno, display: 'flex',
              alignItems: 'center', justifyContent: 'center', color: C.ink2,
            }}>
              <Icono nombre={t.icono} size={21} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.ink1 }}>{t.nombre}</div>
              <div style={{ fontSize: 12, color: C.ink3, marginTop: 2 }}>{t.sub}</div>
            </div>

            {t.valor && (
              <div style={{ fontSize: 15, fontWeight: 800, color: C.ink1, ...CIFRAS }}>
                {t.valor}
              </div>
            )}
            <span style={{ color: C.chevron, display: 'flex', marginLeft: 2 }}>
              <Icono nombre="chevron" size={15} />
            </span>
          </Link>
        ))}
      </div>

      <div style={{
        fontSize: 11, color: C.ink3, textAlign: 'center',
        padding: '22px 30px 40px', lineHeight: 1.5,
      }}>
        Todo se guarda en este navegador.
      </div>
    </div>
  )
}
