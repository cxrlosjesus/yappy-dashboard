'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import type { Deuda } from '@/types/deudas'
import type { CuentaAhorro } from '@/types/ahorros'
import { resumenDeudas } from '@/lib/deudas-calc'
import { getNextQuincena } from '@/lib/quincenas'
import { leerConfig, guardarConfig, normalizarDias, CONFIG_DEFAULT, type Config } from '@/lib/config'
import { C, CIFRAS } from '@/lib/colores'
import { analizar, leerCategorias, leerEstados } from '@/lib/gastos-calc'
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

// ── Ajustes ───────────────────────────────────────────────────────────────────

function HojaAjustes({ config, onGuardar, onCerrar }: {
  config: Config
  onGuardar: (c: Config) => void
  onCerrar: () => void
}) {
  const [d1, setD1] = useState(String(config.dias_quincena[0]))
  const [d2, setD2] = useState(String(config.dias_quincena[1]))
  const [i1, setI1] = useState(String(config.ingresos[0]))
  const [i2, setI2] = useState(String(config.ingresos[1]))

  const dias   = normalizarDias(parseInt(d1) || 0, parseInt(d2) || 0)
  const m1     = parseFloat(i1)
  const m2     = parseFloat(i2)
  const valido = !isNaN(m1) && m1 >= 0 && !isNaN(m2) && m2 >= 0
  const mes    = valido ? m1 + m2 : 0

  // Los montos siguen a los días: si se invierten al normalizar, el ingreso
  // tiene que viajar con su día, no quedarse en la posición del formulario.
  const invertido = (parseInt(d1) || 0) > (parseInt(d2) || 0)
  const ingresos: [number, number] = invertido ? [m2, m1] : [m1, m2]

  const campoDia = {
    width: 62, border: `1.5px solid ${C.linea}`, borderRadius: 10,
    padding: '11px 10px', fontSize: 15, fontWeight: 700, outline: 'none',
    boxSizing: 'border-box' as const, background: C.hoja, color: C.ink1,
    textAlign: 'center' as const, ...CIFRAS,
  }
  const campoMonto = {
    flex: 1, minWidth: 0, border: `1.5px solid ${C.linea}`, borderRadius: 10,
    padding: '11px 12px', fontSize: 15, fontWeight: 700, outline: 'none',
    boxSizing: 'border-box' as const, background: C.hoja, color: C.ink1, ...CIFRAS,
  }
  const etiqueta = { fontSize: 11, color: C.inkHead, fontWeight: 600, marginBottom: 8 } as const

  const fila = (dia: string, setDia: (v: string) => void, monto: string, setMonto: (v: string) => void) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <span style={{ fontSize: 12, color: C.ink3, width: 26 }}>día</span>
      <input type="number" min="1" max="31" inputMode="numeric" value={dia}
             onChange={e => setDia(e.target.value)} style={campoDia} />
      <span style={{ fontSize: 15, fontWeight: 700, color: C.chevron }}>$</span>
      <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={monto}
             onChange={e => setMonto(e.target.value)} style={campoMonto} />
    </div>
  )

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(10,16,36,0.35)', zIndex: 300 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: C.hoja,
        borderRadius: '20px 20px 0 0', padding: '20px 20px 34px',
        zIndex: 400, boxShadow: '0 -4px 30px rgba(10,16,36,0.18)',
        maxHeight: '92vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: C.ink1 }}>Ajustes</span>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}>
            <Icono nombre="cerrar" size={17} />
          </button>
        </div>

        <div style={etiqueta}>CUÁNDO Y CUÁNTO TE PAGAN</div>
        {fila(d1, setD1, i1, setI1)}
        {fila(d2, setD2, i2, setI2)}

        <div style={{
          display: 'flex', justifyContent: 'space-between',
          background: C.canvas, borderRadius: 10, padding: '10px 13px', marginTop: 12,
        }}>
          <span style={{ fontSize: 12, color: C.ink2 }}>Al mes</span>
          <span style={{ fontSize: 13, fontWeight: 800, color: C.ink1, ...CIFRAS }}>
            ${mes.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div style={{ fontSize: 11, color: C.ink3, lineHeight: 1.55, margin: '10px 0 22px' }}>
          Las quincenas caerán el {dias[0]} y el {dias[1]} de cada mes, cada una con
          su propio monto — no tienen que ser iguales. En los meses más cortos la
          fecha se recorta al último día. De esto dependen el “en mano” del
          checklist, el prorrateo de las suscripciones y el porcentaje que se
          llevan las deudas.
        </div>

        <button
          onClick={() => { if (valido) onGuardar({ dias_quincena: dias, ingresos }) }}
          disabled={!valido}
          style={{
            width: '100%', padding: '13px', borderRadius: 12, border: 'none',
            background: valido ? C.acento : C.linea,
            color: valido ? C.onDark : C.ink3,
            fontSize: 14, fontWeight: 700, cursor: valido ? 'pointer' : 'default',
          }}
        >
          Guardar
        </button>
      </div>
    </>
  )
}

export default function InicioClient() {
  const [deudas, setDeudas]   = useState<Deuda[]>([])
  const [cuentas, setCuentas] = useState<CuentaAhorro[]>([])
  const [gastos, setGastos]   = useState<{ mes: string; total: number } | null>(null)
  const [config, setConfig]   = useState<Config>(CONFIG_DEFAULT)
  const [listo, setListo]     = useState(false)
  const [ajustes, setAjustes] = useState(false)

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
    try {
      const ultimo = leerEstados().sort((a, b) => b.periodo.localeCompare(a.periodo))[0]
      if (ultimo) {
        const [y, m] = ultimo.periodo.split('-')
        setGastos({ mes: `${MESES[Number(m) - 1]} ${y}`, total: analizar(ultimo, leerCategorias()).total })
      }
    } catch {}
    setConfig(leerConfig())
    setListo(true)
  }, [])

  const quincena  = getNextQuincena(new Date(), config.dias_quincena)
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
    {
      ruta: '/mis-gastos',
      icono: 'grafico',
      nombre: 'Gastos',
      sub: !listo ? ' ' : gastos ? `En ${gastos.mes}` : 'Sube tu estado de cuenta',
      valor: gastos ? fmt(gastos.total) : '',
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 12, color: C.inkHead }}>Mis finanzas</div>
            <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.6, marginTop: 6 }}>
              ¿Qué vemos hoy?
            </div>
          </div>
          <button
            onClick={() => setAjustes(true)}
            title="Ajustes"
            style={{
              background: C.hoja, border: `1px solid ${C.linea}`, borderRadius: 11,
              color: C.ink2, padding: 9, cursor: 'pointer', display: 'flex',
            }}
          >
            <Icono nombre="ajustes" size={18} />
          </button>
        </div>
      </div>

      {/* ── Hoja con los módulos ──────────────────────────────────────────── */}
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
        Te pagan el {config.dias_quincena[0]} y el {config.dias_quincena[1]} · todo se guarda en este navegador.
      </div>

      {ajustes && (
        <HojaAjustes
          config={config}
          onGuardar={c => { guardarConfig(c); setConfig(c); setAjustes(false) }}
          onCerrar={() => setAjustes(false)}
        />
      )}
    </div>
  )
}
