'use client'

import Link from 'next/link'
import { useState, useEffect, useMemo } from 'react'
import type { Deuda, DeudaTipo } from '@/types/deudas'
import { proyectarDeuda, resumenDeudas, ordenarEstrategia, type ProyeccionDeuda } from '@/lib/deudas-calc'
import { leerConfig, ingresoMensual, CONFIG_DEFAULT, type Config } from '@/lib/config'
import { INICIO } from '@/lib/modulos'
import { C, CIFRAS } from '@/lib/colores'
import { Icono, ICONOS_DEUDAS } from './Iconos'

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
const STORAGE_DEUDAS = 'deudas_lista'

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtMes(d: Date | null) {
  return d ? `${MESES[d.getMonth()]} ${d.getFullYear()}` : '—'
}

function fmtFecha(d: Date | null) {
  return d ? `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}` : '—'
}

function fmtDuracion(meses: number) {
  if (meses <= 0) return 'listo'
  const a = Math.floor(meses / 12)
  const m = meses % 12
  if (a === 0) return `${m} ${m === 1 ? 'mes' : 'meses'}`
  if (m === 0) return `${a} ${a === 1 ? 'año' : 'años'}`
  return `${a}a ${m}m`
}

function hoyISO() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

// ── Config visual ──────────────────────────────────────────────────────────────

const TIPO_CONFIG: Record<DeudaTipo, { label: string; color: string }> = {
  tarjeta:  { label: 'Tarjeta',  color: '#E53935' },
  prestamo: { label: 'Préstamo', color: '#0057FF' },
  personal: { label: 'Personal', color: '#BA7517' },
  otro:     { label: 'Otro',     color: '#7B5EA7' },
}

const TIPOS: DeudaTipo[] = ['tarjeta', 'prestamo', 'personal', 'otro']



const ATAJOS_ABONO = [25, 50, 100, 200]

// `pago_mensual` siempre guarda el total del mes. Esto devuelve lo que la
// persona paga de verdad cada vez, para no enseñarle un número que no reconoce.
function cuota(d: Deuda): { monto: number; cada: string; corto: string } {
  return d.frecuencia === 'quincenal'
    ? { monto: d.pago_mensual / 2, cada: 'por quincena', corto: '/quincena' }
    : { monto: d.pago_mensual,     cada: 'al mes',       corto: '/mes' }
}

// ── Formulario deuda ───────────────────────────────────────────────────────────

interface FormDeuda {
  nombre: string
  emoji: string
  tipo: DeudaTipo
  saldo: string
  pago_mensual: string
  frecuencia: 'mensual' | 'quincenal'
  tasa_anual: string
  monto_original: string
  dia_pago: string
  acreedor: string
}

function ModalDeuda({ deudaEditar, onGuardar, onCerrar }: {
  deudaEditar?: Deuda
  onGuardar: (d: Deuda) => void
  onCerrar: () => void
}) {
  const [form, setForm] = useState<FormDeuda>({
    nombre:         deudaEditar?.nombre ?? '',
    emoji:          deudaEditar?.emoji ?? 'tarjeta',
    tipo:           deudaEditar?.tipo ?? 'tarjeta',
    saldo:          deudaEditar ? String(deudaEditar.saldo) : '',
    // Se muestra lo que el usuario paga de verdad: si es quincenal, la mitad
    // del mes. Internamente `pago_mensual` siempre guarda el total mensual.
    pago_mensual:   deudaEditar
      ? String(deudaEditar.frecuencia === 'quincenal' ? deudaEditar.pago_mensual / 2 : deudaEditar.pago_mensual)
      : '',
    frecuencia:     deudaEditar?.frecuencia ?? 'mensual',
    tasa_anual:     deudaEditar?.tasa_anual ? String(deudaEditar.tasa_anual) : '',
    monto_original: deudaEditar?.monto_original ? String(deudaEditar.monto_original) : '',
    dia_pago:       deudaEditar?.dia_pago ? String(deudaEditar.dia_pago) : '',
    acreedor:       deudaEditar?.acreedor ?? '',
  })
  // Si la deuda ya trae datos opcionales, la sección abre sola: esconderle a
  // alguien un campo que él mismo llenó es peor que mostrar uno de más.
  const [masDetalles, setMasDetalles] = useState(
    Boolean(deudaEditar?.dia_pago || deudaEditar?.monto_original || deudaEditar?.acreedor)
  )

  const saldoNum = parseFloat(form.saldo) || 0
  const pagoCapturado = parseFloat(form.pago_mensual) || 0
  // Todo el cálculo (amortización, resumen, cronograma) trabaja en meses, así
  // que una cuota quincenal se guarda duplicada.
  const pagoNum  = form.frecuencia === 'quincenal' ? pagoCapturado * 2 : pagoCapturado
  const tasaNum  = parseFloat(form.tasa_anual) || 0
  const valido   = form.nombre.trim() !== '' && saldoNum > 0 && pagoNum > 0

  // Vista previa en vivo mientras escribe
  const preview = useMemo<ProyeccionDeuda | null>(() => {
    if (saldoNum <= 0 || pagoNum <= 0) return null
    return proyectarDeuda({
      id: 'preview', nombre: '', emoji: '', tipo: form.tipo,
      saldo: saldoNum, pago_mensual: pagoNum, tasa_anual: tasaNum,
      frecuencia: form.frecuencia,
      ...(form.dia_pago ? { dia_pago: parseInt(form.dia_pago) } : {}),
      creada: hoyISO(), abonos: [],
    })
  }, [saldoNum, pagoNum, tasaNum, form.dia_pago, form.tipo])

  function guardar() {
    if (!valido) return
    const originalNum = parseFloat(form.monto_original) || 0
    const diaNum      = parseInt(form.dia_pago) || 0
    const nueva: Deuda = {
      id: deudaEditar?.id ?? `deuda-${Date.now()}`,
      nombre: form.nombre.trim(),
      emoji: form.emoji,
      tipo: form.tipo,
      saldo: saldoNum,
      pago_mensual: pagoNum,
      frecuencia: form.frecuencia,
      tasa_anual: tasaNum,
      ...(originalNum > 0 ? { monto_original: originalNum } : {}),
      ...(diaNum >= 1 && diaNum <= 31 ? { dia_pago: diaNum } : {}),
      ...(form.acreedor.trim() ? { acreedor: form.acreedor.trim() } : {}),
      creada: deudaEditar?.creada ?? hoyISO(),
      abonos: deudaEditar?.abonos ?? [],
    }
    onGuardar(nueva)
  }

  // 16px en los inputs no es capricho: por debajo de eso Safari en iPhone hace
  // zoom al enfocar el campo y descuadra la hoja.
  const labelStyle = { fontSize: 11, color: C.inkHead, marginBottom: 7, fontWeight: 600 } as const
  const inputStyle = {
    width: '100%', border: `1.5px solid ${C.linea}`, borderRadius: 12,
    padding: '13px 14px', fontSize: 16, outline: 'none',
    boxSizing: 'border-box' as const, background: C.hoja, color: C.ink1,
  }
  const ayuda = { fontSize: 11, color: C.ink3, marginTop: 5 } as const
  const grupo = { marginBottom: 18 } as const

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(10,16,36,0.35)', zIndex: 300 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: C.hoja,
        borderRadius: '20px 20px 0 0',
        zIndex: 400, boxShadow: '0 -4px 30px rgba(10,16,36,0.18)',
        // La hoja es una columna: cabecera y botón fijos, y solo el medio
        // rueda. En un celular el botón de guardar quedaba al fondo de todo.
        maxHeight: '90dvh', display: 'flex', flexDirection: 'column',
      }}>
        {/* Cabecera fija */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '18px 20px 14px', borderBottom: `1px solid ${C.linea}`, flexShrink: 0,
        }}>
          <span style={{ fontSize: 17, fontWeight: 800, color: C.ink1 }}>
            {deudaEditar ? 'Editar deuda' : 'Nueva deuda'}
          </span>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}>
            <Icono nombre="cerrar" size={18} />
          </button>
        </div>

        {/* Cuerpo con scroll */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px 8px' }}>

          <div style={grupo}>
            <div style={labelStyle}>NOMBRE</div>
            <input
              value={form.nombre}
              onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: Tarjeta Banco General"
              style={inputStyle}
            />
          </div>

          <div style={grupo}>
            <div style={labelStyle}>ICONO</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {ICONOS_DEUDAS.map(ic => (
                <button
                  key={ic}
                  onClick={() => setForm(f => ({ ...f, emoji: ic }))}
                  aria-label={ic}
                  style={{
                    width: 44, height: 44, borderRadius: 12, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1.5px solid',
                    borderColor: form.emoji === ic ? C.acento : 'transparent',
                    background: form.emoji === ic ? C.canvas : C.relleno,
                    color: form.emoji === ic ? C.ink1 : C.ink3,
                  }}
                >
                  <Icono nombre={ic} size={20} />
                </button>
              ))}
            </div>
          </div>

          <div style={grupo}>
            <div style={labelStyle}>TIPO</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {TIPOS.map(t => (
                <button
                  key={t}
                  onClick={() => setForm(f => ({ ...f, tipo: t }))}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                    padding: '12px 8px', borderRadius: 12, border: '1.5px solid',
                    borderColor: form.tipo === t ? C.acento : C.linea,
                    background: form.tipo === t ? C.canvas : C.hoja,
                    color: form.tipo === t ? C.ink1 : C.ink2,
                    fontSize: 13, fontWeight: form.tipo === t ? 700 : 600, cursor: 'pointer',
                  }}
                >
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: TIPO_CONFIG[t].color, flexShrink: 0,
                  }} />
                  {TIPO_CONFIG[t].label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, ...grupo }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={labelStyle}>SALDO ACTUAL</div>
              <input type="number" min="0" step="0.01" inputMode="decimal" value={form.saldo}
                onChange={e => setForm(f => ({ ...f, saldo: e.target.value }))}
                placeholder="1500.00" style={inputStyle} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={labelStyle}>{form.frecuencia === 'quincenal' ? 'POR QUINCENA' : 'PAGO AL MES'}</div>
              <input type="number" min="0" step="0.01" inputMode="decimal" value={form.pago_mensual}
                onChange={e => setForm(f => ({ ...f, pago_mensual: e.target.value }))}
                placeholder="100.00" style={inputStyle} />
            </div>
          </div>

          <div style={grupo}>
            <div style={labelStyle}>CADA CUÁNTO LO PAGAS</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {([
                { v: 'mensual'   as const, label: 'Al mes' },
                { v: 'quincenal' as const, label: 'Por quincena' },
              ]).map(({ v, label }) => (
                <button
                  key={v}
                  onClick={() => setForm(f => ({ ...f, frecuencia: v }))}
                  style={{
                    flex: 1, padding: '12px', borderRadius: 12, border: '1.5px solid',
                    borderColor: form.frecuencia === v ? C.acento : C.linea,
                    background: form.frecuencia === v ? C.acento : C.hoja,
                    color: form.frecuencia === v ? C.onDark : C.ink2,
                    fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {form.frecuencia === 'quincenal' && pagoCapturado > 0 && (
              <div style={ayuda}>
                Son {fmt(pagoCapturado * 2)} al mes. Aparece en las dos quincenas del checklist.
              </div>
            )}
          </div>

          <div style={grupo}>
            <div style={labelStyle}>INTERÉS ANUAL (%)</div>
            <input type="number" min="0" step="0.01" inputMode="decimal" value={form.tasa_anual}
              onChange={e => setForm(f => ({ ...f, tasa_anual: e.target.value }))}
              placeholder="0" style={inputStyle} />
            <div style={ayuda}>0 si no cobra interés</div>
          </div>

          {/* Lo opcional, plegado: la mayoría de las deudas no lo necesita y
              tener nueve campos a la vez hacía la hoja imposible en celular. */}
          <button
            onClick={() => setMasDetalles(v => !v)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, width: '100%',
              background: 'none', border: 'none', padding: '4px 0 14px',
              color: C.ink2, fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            <span style={{
              display: 'flex',
              transform: masDetalles ? 'rotate(90deg)' : 'none',
              transition: 'transform 0.18s ease',
            }}>
              <Icono nombre="chevron" size={14} />
            </span>
            Más detalles (opcional)
          </button>

          {masDetalles && (
            <>
              <div style={grupo}>
                <div style={labelStyle}>DÍA DE PAGO</div>
                <input type="number" min="1" max="31" inputMode="numeric" value={form.dia_pago}
                  onChange={e => setForm(f => ({ ...f, dia_pago: e.target.value }))}
                  placeholder="Ej: 15" style={inputStyle} />
                <div style={ayuda}>Para saber en qué quincena apartar la cuota</div>
              </div>

              <div style={grupo}>
                <div style={labelStyle}>MONTO ORIGINAL</div>
                <input type="number" min="0" step="0.01" inputMode="decimal" value={form.monto_original}
                  onChange={e => setForm(f => ({ ...f, monto_original: e.target.value }))}
                  placeholder="Opcional" style={inputStyle} />
                <div style={ayuda}>Para ver cuánto llevas pagado</div>
              </div>

              <div style={grupo}>
                <div style={labelStyle}>ACREEDOR</div>
                <input value={form.acreedor}
                  onChange={e => setForm(f => ({ ...f, acreedor: e.target.value }))}
                  placeholder="Banco o persona" style={inputStyle} />
              </div>
            </>
          )}

          {/* Vista previa de la proyección */}
          {preview && (
            <div style={{
              background: preview.nuncaTermina ? '#FDECEC' : C.canvas,
              border: `1px solid ${preview.nuncaTermina ? '#F3C9C7' : C.linea}`,
              borderRadius: 14, padding: '13px 15px', marginBottom: 8,
            }}>
              {preview.nuncaTermina ? (
                <div style={{ fontSize: 12, color: C.malText, lineHeight: 1.5 }}>
                  Con {fmt(pagoNum)} al mes esta deuda <b>nunca se termina</b>: solo el interés
                  del primer mes es {fmt(preview.interesPrimerMes)}. Sube el abono.
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 11, color: C.inkHead, marginBottom: 3 }}>
                    Pagando {fmt(pagoNum)} al mes
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.ink1 }}>
                    Terminas en {fmtMes(preview.fechaFin)}
                  </div>
                  <div style={{ fontSize: 11, color: C.ink3, marginTop: 3 }}>
                    {preview.meses} pagos · {fmtDuracion(preview.meses)}
                    {preview.totalIntereses > 0 ? ` · ${fmt(preview.totalIntereses)} en intereses` : ''}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Botón fijo: siempre alcanzable, sin rodar hasta el fondo */}
        <div style={{
          flexShrink: 0, padding: '12px 20px',
          paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
          borderTop: `1px solid ${C.linea}`, background: C.hoja,
        }}>
          <button
            onClick={guardar}
            disabled={!valido}
            style={{
              width: '100%', padding: '15px', borderRadius: 13, border: 'none',
              background: valido ? C.acento : C.linea,
              color: valido ? C.onDark : C.ink3,
              fontSize: 15, fontWeight: 700, cursor: valido ? 'pointer' : 'default',
            }}
          >
            {deudaEditar ? 'Guardar cambios' : 'Agregar deuda'}
          </button>
        </div>
      </div>
    </>
  )
}

// ── Modal: registrar abono ─────────────────────────────────────────────────────

function ModalAbono({ deuda, montoInicial, onGuardar, onCerrar }: {
  deuda: Deuda
  montoInicial?: number
  onGuardar: (monto: number, fecha: string) => void
  onCerrar: () => void
}) {
  const [monto, setMonto] = useState(String(montoInicial && montoInicial > 0 ? montoInicial : cuota(deuda).monto))
  const [fecha, setFecha] = useState(hoyISO())

  const montoNum   = parseFloat(monto) || 0
  const valido     = montoNum > 0
  const nuevoSaldo = Math.max(Math.round((deuda.saldo - montoNum) * 100) / 100, 0)

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 500 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: '#fff',
        borderRadius: '20px 20px 0 0', padding: '20px 20px 36px',
        zIndex: 600, boxShadow: '0 -4px 30px rgba(0,0,0,0.15)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <span style={{ fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, color: C.ink1 }}>
            <Icono nombre={deuda.emoji} size={19} /> Registrar abono
          </span>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}><Icono nombre="cerrar" size={17} /></button>
        </div>

        <div style={{ fontSize: 11, color: '#888', marginBottom: 6, fontWeight: 600 }}>MONTO ($)</div>
        <input
          type="number" min="0" step="0.01" value={monto}
          onChange={e => setMonto(e.target.value)}
          style={{
            width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '12px',
            fontSize: 18, fontWeight: 700, outline: 'none', boxSizing: 'border-box', marginBottom: 14,
          }}
        />

        <div style={{ fontSize: 11, color: '#888', marginBottom: 6, fontWeight: 600 }}>FECHA</div>
        <input
          type="date" value={fecha}
          onChange={e => setFecha(e.target.value)}
          style={{
            width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '10px 12px',
            fontSize: 14, outline: 'none', boxSizing: 'border-box', marginBottom: 16,
          }}
        />

        <div style={{ background: '#F5F5F7', borderRadius: 12, padding: '12px 14px', marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, color: '#666' }}>Saldo después del abono</span>
          <span style={{ fontSize: 14, fontWeight: 800, color: nuevoSaldo === 0 ? '#1D9E75' : '#111' }}>
            {fmt(nuevoSaldo)}
          </span>
        </div>

        <button
          onClick={() => { if (valido) onGuardar(montoNum, fecha) }}
          disabled={!valido}
          style={{
            width: '100%', padding: '14px', borderRadius: 12, border: 'none',
            background: valido ? '#1D9E75' : '#E8E8E8',
            color: valido ? '#fff' : '#aaa',
            fontSize: 14, fontWeight: 700, cursor: valido ? 'pointer' : 'default',
          }}
        >
          Registrar abono
        </button>
      </div>
    </>
  )
}

// ── Detalle de una deuda ───────────────────────────────────────────────────────

function DetalleDeuda({ deuda, onCerrar, onEditar, onAbonar, onAjustarSaldo, onEliminar }: {
  deuda: Deuda
  onCerrar: () => void
  onEditar: () => void
  onAbonar: (monto?: number) => void
  onAjustarSaldo: (saldo: number) => void
  onEliminar: () => void
}) {
  const [abono, setAbono] = useState('')
  const [editSaldo, setEditSaldo]   = useState(false)
  const [saldoDraft, setSaldoDraft] = useState('')
  const [verTodo, setVerTodo] = useState(false)
  const [confirmar, setConfirmar] = useState(false)

  // Al registrar un abono el saldo baja y la simulación anterior deja de aplicar.
  useEffect(() => { setAbono('') }, [deuda.saldo])

  const abonoNum      = Math.max(parseFloat(abono) || 0, 0)
  const abonoAplicado = Math.min(abonoNum, deuda.saldo)
  const saldoDespues  = Math.max(Math.round((deuda.saldo - abonoAplicado) * 100) / 100, 0)

  function abrirEditSaldo() {
    setSaldoDraft(String(deuda.saldo))
    setEditSaldo(true)
  }

  function guardarSaldo() {
    const n = parseFloat(saldoDraft)
    if (!isNaN(n) && n >= 0) onAjustarSaldo(Math.round(n * 100) / 100)
    setEditSaldo(false)
  }

  const base     = useMemo(() => proyectarDeuda(deuda, 0), [deuda])
  const conAbono = useMemo(() => proyectarDeuda(deuda, 0, undefined, abonoAplicado), [deuda, abonoAplicado])

  const original = deuda.monto_original && deuda.monto_original > 0 ? deuda.monto_original : deuda.saldo
  const pagado   = Math.max(original - deuda.saldo, 0)
  const pct      = original > 0 ? Math.min((pagado / original) * 100, 100) : 0

  const mesesAhorrados   = base.nuncaTermina || conAbono.nuncaTermina ? 0 : base.meses - conAbono.meses
  const interesAhorrado  = base.nuncaTermina || conAbono.nuncaTermina ? 0 : base.totalIntereses - conAbono.totalIntereses

  const cuotas = verTodo ? conAbono.cronograma : conAbono.cronograma.slice(0, 6)
  const color  = TIPO_CONFIG[deuda.tipo].color

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 200 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: C.canvas,
        borderRadius: '22px 22px 0 0', zIndex: 300,
        boxShadow: '0 -4px 30px rgba(0,0,0,0.18)',
        maxHeight: '92vh', overflowY: 'auto',
      }}>
        {/* Cabecera */}
        <div style={{ background: C.canvas, color: C.ink1, padding: '20px 20px 22px', borderRadius: '22px 22px 0 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <div style={{
                width: 40, height: 40, borderRadius: 13, background: C.hoja,
                border: `1px solid ${C.linea}`, color: TIPO_CONFIG[deuda.tipo].color,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Icono nombre={deuda.emoji} size={21} />
              </div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800, color: C.ink1 }}>{deuda.nombre}</div>
                <div style={{ fontSize: 11, color: C.inkHead, marginTop: 2 }}>
                  {TIPO_CONFIG[deuda.tipo].label}
                  {deuda.frecuencia === 'quincenal' ? ' · quincenal' : ''}
                  {deuda.acreedor ? ` · ${deuda.acreedor}` : ''}
                  {deuda.tasa_anual > 0 ? ` · ${deuda.tasa_anual}% anual` : ' · sin interés'}
                </div>
              </div>
            </div>
            <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}>
              <Icono nombre="cerrar" size={17} />
            </button>
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 10, color: C.inkHead, fontWeight: 700, letterSpacing: 1 }}>SALDO PENDIENTE</span>
              {!editSaldo && (
                <button
                  onClick={abrirEditSaldo}
                  style={{
                    background: C.hoja, border: `1px solid ${C.linea}`, borderRadius: 8,
                    color: C.ink2, fontSize: 11, fontWeight: 600,
                    padding: '4px 10px 4px 8px', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 4,
                  }}
                >
                  <Icono nombre="lapiz" size={12} /> Corregir
                </button>
              )}
            </div>

            {editSaldo ? (
              <div style={{ marginTop: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 26, fontWeight: 800, color: C.chevron }}>$</span>
                  <input
                    type="number" min="0" step="0.01" inputMode="decimal" autoFocus
                    value={saldoDraft}
                    onChange={e => setSaldoDraft(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') guardarSaldo()
                      if (e.key === 'Escape') setEditSaldo(false)
                    }}
                    style={{
                      flex: 1, minWidth: 0, background: 'transparent', color: C.ink1,
                      border: 'none', borderBottom: `2px solid ${C.pista}`,
                      outline: 'none', fontSize: 30, fontWeight: 800, letterSpacing: -1,
                      padding: '0 0 2px', ...CIFRAS,
                    }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    onClick={guardarSaldo}
                    style={{
                      flex: 1, padding: '9px', borderRadius: 10, border: 'none',
                      background: C.ok, color: C.onDark, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    Guardar
                  </button>
                  <button
                    onClick={() => setEditSaldo(false)}
                    style={{
                      flex: 1, padding: '9px', borderRadius: 10, border: `1px solid ${C.linea}`,
                      background: C.hoja, color: C.ink2, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    }}
                  >
                    Cancelar
                  </button>
                </div>
                <div style={{ fontSize: 10, color: C.ink3, marginTop: 8, lineHeight: 1.4 }}>
                  Para cuadrar con lo que dice el banco. Si lo que hiciste fue pagar,
                  usa mejor “Registrar abono”.
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, marginTop: 2, color: C.ink1, ...CIFRAS }}>
                {fmt(deuda.saldo)}
              </div>
            )}
          </div>

          {/* Progreso */}
          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.inkHead, marginBottom: 5 }}>
              <span>Pagado {fmt(pagado)}</span>
              <span>{pct.toFixed(0)}% de {fmt(original)}</span>
            </div>
            <div style={{ background: C.pista, borderRadius: 10, height: 8, overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 10, width: `${pct}%`, background: C.ok,
                transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
              }} />
            </div>
          </div>
        </div>
        <div style={{ padding: '14px 14px 32px' }}>
          {/* Aviso: el abono no cubre intereses */}
          {base.nuncaTermina && (
            <div style={{
              background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: 14,
              padding: '13px 15px', marginBottom: 10, fontSize: 12, color: '#991B1B', lineHeight: 1.5,
            }}>
              <b>Esta deuda no baja.</b> El interés del primer mes es {fmt(base.interesPrimerMes)} y
              estás abonando {fmt(cuota(deuda).monto)} {cuota(deuda).cada}. Necesitas pagar más que el interés para
              que el saldo empiece a bajar.
            </div>
          )}

          {/* Proyección */}
          {!base.nuncaTermina && (
            <div style={{ background: '#fff', borderRadius: 18, padding: '16px', marginBottom: 10, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize: 11, color: '#888', fontWeight: 600, marginBottom: 10 }}>
                SI SIGUES PAGANDO {fmt(cuota(deuda).monto)} {cuota(deuda).cada.toUpperCase()}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 14 }}>
                <span style={{ fontSize: 24, fontWeight: 900, color, letterSpacing: -0.5 }}>{fmtMes(base.fechaFin)}</span>
                <span style={{ fontSize: 12, color: '#888' }}>({fmtDuracion(base.meses)})</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { l: 'Pagos restantes', v: String(base.meses) },
                  { l: 'Último pago',     v: fmtFecha(base.fechaFin) },
                  { l: 'Intereses',       v: fmt(base.totalIntereses) },
                  { l: 'Total a pagar',   v: fmt(base.totalAPagar) },
                ].map(({ l, v }) => (
                  <div key={l} style={{ background: '#F7F8FA', borderRadius: 12, padding: '10px 12px' }}>
                    <div style={{ fontSize: 10, color: '#999', marginBottom: 3 }}>{l}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#111' }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Simulador: abono de una sola vez */}
          <div style={{ background: '#fff', borderRadius: 18, padding: '16px', marginBottom: 10, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
            <div style={{ fontSize: 11, color: '#888', fontWeight: 600, marginBottom: 10 }}>¿Y SI ABONO DE UNA?</div>

            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              border: '1.5px solid #E8E8E8', borderRadius: 12, padding: '10px 14px', marginBottom: 10,
            }}>
              <span style={{ fontSize: 18, fontWeight: 700, color: '#bbb' }}>$</span>
              <input
                type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00"
                value={abono}
                onChange={e => setAbono(e.target.value)}
                style={{
                  flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent',
                  fontSize: 20, fontWeight: 800, color: '#111', fontVariantNumeric: 'tabular-nums',
                }}
              />
              {abonoNum > 0 && (
                <button
                  onClick={() => setAbono('')}
                  style={{ background: 'none', border: 'none', color: '#bbb', fontSize: 15, cursor: 'pointer', padding: 0 }}
                >
                  <Icono nombre="cerrar" size={14} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              {ATAJOS_ABONO.map(a => (
                <button
                  key={a}
                  onClick={() => setAbono(String(a))}
                  style={{
                    flex: 1, padding: '9px 4px', borderRadius: 10, border: '1.5px solid',
                    borderColor: abonoNum === a ? '#1A1A2E' : '#E8E8E8',
                    background: abonoNum === a ? '#1A1A2E' : '#fff',
                    color: abonoNum === a ? '#fff' : '#555',
                    fontSize: 11, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  ${a}
                </button>
              ))}
            </div>

            {abonoNum <= 0 ? (
              <div style={{ fontSize: 12, color: '#888', lineHeight: 1.5 }}>
                Escribe cuánto abonarías de una sola vez y te digo cuánto te adelanta.
              </div>
            ) : (
              <>
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: '#F7F8FA', borderRadius: 12, padding: '10px 14px', marginBottom: 10,
                }}>
                  <span style={{ fontSize: 12, color: '#666' }}>Saldo</span>
                  <span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    <span style={{ color: '#999', fontWeight: 500 }}>{fmt(deuda.saldo)}</span>
                    <span style={{ color: '#bbb', margin: '0 6px' }}>→</span>
                    <span style={{ color: saldoDespues === 0 ? '#1D9E75' : '#111' }}>{fmt(saldoDespues)}</span>
                  </span>
                </div>

                {saldoDespues === 0 ? (
                  <div style={{ background: '#E8F8F2', borderRadius: 12, padding: '12px 14px' }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: C.okText, marginBottom: 4 }}>La saldas completa</div>
                    <div style={{ fontSize: 11, color: '#3B7A63', lineHeight: 1.5 }}>
                      Con {fmt(abonoAplicado)} cubres todo lo que queda
                      {interesAhorrado > 0.01 ? <> y te ahorras <b>{fmt(interesAhorrado)}</b> en intereses</> : null}.
                    </div>
                  </div>
                ) : conAbono.nuncaTermina ? (
                  <div style={{ fontSize: 12, color: '#991B1B', lineHeight: 1.5 }}>
                    Aún con ese abono la deuda no baja: la cuota de {fmt(cuota(deuda).monto)} {cuota(deuda).cada} sigue
                    sin cubrir los intereses de {fmt(conAbono.interesPrimerMes)} al mes.
                  </div>
                ) : base.nuncaTermina ? (
                  <div style={{ background: '#E8F8F2', borderRadius: 12, padding: '12px 14px' }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#1D9E75', marginBottom: 4 }}>Con eso sí se paga</div>
                    <div style={{ fontSize: 11, color: '#3B7A63', lineHeight: 1.5 }}>
                      Bajando el saldo a {fmt(saldoDespues)} la cuota vuelve a cubrir los intereses:
                      terminas en <b>{fmtMes(conAbono.fechaFin)}</b> ({fmtDuracion(conAbono.meses)}).
                    </div>
                  </div>
                ) : (
                  <div style={{ background: '#E8F8F2', borderRadius: 12, padding: '12px 14px' }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#1D9E75', marginBottom: 4 }}>
                      Terminas en {fmtMes(conAbono.fechaFin)}
                    </div>
                    <div style={{ fontSize: 11, color: '#3B7A63', lineHeight: 1.5 }}>
                      Abonando {fmt(abonoAplicado)} de una{' '}
                      {mesesAhorrados > 0
                        ? <>acabas <b>{mesesAhorrados} {mesesAhorrados === 1 ? 'mes' : 'meses'} antes</b></>
                        : <>no te quitas ningún mes</>}
                      {interesAhorrado > 0.01 ? <> y te ahorras <b>{fmt(interesAhorrado)}</b> en intereses</> : null}.
                    </div>
                  </div>
                )}

                <button
                  onClick={() => onAbonar(abonoAplicado)}
                  style={{
                    width: '100%', marginTop: 10, padding: '12px', borderRadius: 12,
                    border: '1.5px solid #1D9E75', background: '#fff', color: '#1D9E75',
                    fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  Registrar este abono
                </button>
              </>
            )}
          </div>

          {/* Cronograma */}
          {conAbono.cronograma.length > 0 && (
            <div style={{ background: '#fff', borderRadius: 18, padding: '16px', marginBottom: 10, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 600 }}>CRONOGRAMA</span>
                {conAbono.cronograma.length > 6 && (
                  <button
                    onClick={() => setVerTodo(v => !v)}
                    style={{ background: 'none', border: 'none', color: '#0057FF', fontSize: 11, fontWeight: 600, cursor: 'pointer', padding: 0 }}
                  >
                    {verTodo ? 'Ver menos' : `Ver los ${conAbono.cronograma.length}`}
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', fontSize: 10, color: '#bbb', paddingBottom: 6, borderBottom: '1px solid #F0F0F0' }}>
                <span style={{ width: 62 }}>Fecha</span>
                <span style={{ flex: 1, textAlign: 'right' }}>Pago</span>
                {deuda.tasa_anual > 0 && <span style={{ flex: 1, textAlign: 'right' }}>Interés</span>}
                <span style={{ flex: 1, textAlign: 'right' }}>Saldo</span>
              </div>

              <div style={{ maxHeight: verTodo ? 320 : undefined, overflowY: verTodo ? 'auto' : undefined }}>
                {cuotas.map(c => (
                  <div key={c.mes} style={{ display: 'flex', fontSize: 12, padding: '8px 0', borderBottom: '0.5px solid #F5F5F5' }}>
                    <span style={{ width: 62, color: '#666' }}>{MESES[c.fecha.getMonth()]} {String(c.fecha.getFullYear()).slice(2)}</span>
                    <span style={{ flex: 1, textAlign: 'right', color: '#111', fontWeight: 500 }}>{fmt(c.pago)}</span>
                    {deuda.tasa_anual > 0 && <span style={{ flex: 1, textAlign: 'right', color: '#E53935' }}>{fmt(c.interes)}</span>}
                    <span style={{ flex: 1, textAlign: 'right', color: c.saldo === 0 ? '#1D9E75' : '#888', fontWeight: c.saldo === 0 ? 700 : 400 }}>
                      {fmt(c.saldo)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Historial de abonos */}
          {deuda.abonos.length > 0 && (
            <div style={{ background: '#fff', borderRadius: 18, padding: '16px', marginBottom: 10, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize: 11, color: '#888', fontWeight: 600, marginBottom: 10 }}>
                ABONOS Y AJUSTES ({deuda.abonos.length})
              </div>
              {[...deuda.abonos].reverse().slice(0, 8).map((a, i) => (
                <div key={`${a.fecha}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '0.5px solid #F5F5F5', fontSize: 12 }}>
                  <span style={{ color: '#666' }}>
                    {fmtFecha(new Date(a.fecha + 'T12:00:00'))}
                    {a.tipo === 'ajuste' && (
                      <span style={{ color: '#aaa', fontSize: 11, marginLeft: 6 }}>ajuste</span>
                    )}
                  </span>
                  <span style={{ fontWeight: 700, color: a.monto >= 0 ? '#1D9E75' : '#E53935', fontVariantNumeric: 'tabular-nums' }}>
                    {a.monto >= 0 ? '−' : '+'}{fmt(Math.abs(a.monto))}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Acciones */}
          <button
            onClick={() => onAbonar()}
            style={{
              width: '100%', padding: '14px', borderRadius: 14, border: 'none',
              background: '#1D9E75', color: '#fff', fontSize: 14, fontWeight: 700,
              cursor: 'pointer', marginBottom: 8,
            }}
          >
            Registrar abono
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={onEditar}
              style={{
                flex: 1, padding: '12px', borderRadius: 12, border: '1.5px solid #E8E8E8',
                background: '#fff', color: '#333', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}
            >
              Editar
            </button>
            <button
              onClick={() => { if (confirmar) onEliminar(); else { setConfirmar(true); setTimeout(() => setConfirmar(false), 3000) } }}
              style={{
                flex: 1, padding: '12px', borderRadius: 12, border: 'none',
                background: confirmar ? '#DC2626' : '#FEE2E2',
                color: confirmar ? '#fff' : '#DC2626',
                fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}
            >
              {confirmar ? '¿Seguro? Eliminar' : 'Eliminar'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ── Tarjeta de deuda ───────────────────────────────────────────────────────────

function DeudaCard({ deuda, onClick }: { deuda: Deuda; onClick: () => void }) {
  const proy     = useMemo(() => proyectarDeuda(deuda, 0), [deuda])
  const config   = TIPO_CONFIG[deuda.tipo]
  const original = deuda.monto_original && deuda.monto_original > 0 ? deuda.monto_original : deuda.saldo
  const pagado   = Math.max(original - deuda.saldo, 0)
  const pct      = original > 0 ? Math.min((pagado / original) * 100, 100) : 0

  return (
    <div
      onClick={onClick}
      style={{
        background: '#fff', borderRadius: 18, padding: '15px 16px', marginBottom: 10,
        boxShadow: '0 1px 6px rgba(0,0,0,0.06)', cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 42, height: 42, borderRadius: 13, flexShrink: 0,
          background: config.color + '14',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
        }}>
          <Icono nombre={deuda.emoji} size={20} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#111' }}>{deuda.nombre}</div>
          <div style={{ fontSize: 11, color: '#aaa', marginTop: 2 }}>
            {fmt(cuota(deuda).monto)}{cuota(deuda).corto}
            {deuda.tasa_anual > 0 ? ` · ${deuda.tasa_anual}%` : ''}
            {deuda.dia_pago ? ` · día ${deuda.dia_pago}` : ''}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#111' }}>{fmt(deuda.saldo)}</div>
          <div style={{ fontSize: 10, color: '#bbb' }}>pendiente</div>
        </div>
      </div>

      {/* Barra de progreso */}
      <div style={{ background: '#F0F0F0', borderRadius: 6, height: 5, overflow: 'hidden', margin: '12px 0 8px' }}>
        <div style={{
          height: '100%', borderRadius: 6, width: `${pct}%`,
          background: `linear-gradient(90deg, ${config.color}, ${config.color}99)`,
          transition: 'width 0.4s ease',
        }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {proy.nuncaTermina ? (
          <span style={{ fontSize: 11, color: '#DC2626', fontWeight: 600 }}>
            El abono no cubre los intereses
          </span>
        ) : (
          <span style={{ fontSize: 11, color: '#666' }}>
            Terminas <b style={{ color: config.color }}>{fmtMes(proy.fechaFin)}</b> · {proy.meses} pagos
          </span>
        )}
        <span style={{ fontSize: 11, color: '#bbb' }}>{pct.toFixed(0)}% pagado →</span>
      </div>
    </div>
  )
}

// ── Página principal ───────────────────────────────────────────────────────────

export default function DeudasClient() {
  const [deudas, setDeudas] = useState<Deuda[]>([])
  const [loaded, setLoaded] = useState(false)

  const [detalle, setDetalle]       = useState<string | null>(null)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [deudaEditar, setDeudaEditar] = useState<Deuda | undefined>(undefined)
  const [abonando, setAbonando]     = useState<string | null>(null)
  const [abonoSugerido, setAbonoSugerido] = useState<number | undefined>(undefined)
  const [config, setConfig] = useState<Config>(CONFIG_DEFAULT)
  useEffect(() => { setConfig(leerConfig()) }, [])
  const [estrategia, setEstrategia] = useState<'avalancha' | 'bola_nieve' | null>(null)

  // Cargar de localStorage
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

  // Persistir
  useEffect(() => {
    if (!loaded) return
    localStorage.setItem(STORAGE_DEUDAS, JSON.stringify(deudas))
  }, [deudas, loaded])

  const resumen = useMemo(() => resumenDeudas(deudas), [deudas])

  const listaOrdenada = useMemo(() => {
    if (!estrategia) return deudas
    return ordenarEstrategia(deudas, estrategia)
  }, [deudas, estrategia])

  const deudaDetalle = deudas.find(d => d.id === detalle)
  const deudaAbono   = deudas.find(d => d.id === abonando)

  function guardarDeuda(nueva: Deuda) {
    setDeudas(prev => prev.some(d => d.id === nueva.id)
      ? prev.map(d => (d.id === nueva.id ? nueva : d))
      : [...prev, nueva])
    setMostrarForm(false)
    setDeudaEditar(undefined)
  }

  function eliminarDeuda(id: string) {
    setDeudas(prev => prev.filter(d => d.id !== id))
    setDetalle(null)
  }

  // Corregir el saldo a mano (cuadrar con el banco). Queda anotado como ajuste
  // para que el número no cambie sin dejar rastro.
  function ajustarSaldo(id: string, nuevo: number) {
    setDeudas(prev => prev.map(d => {
      if (d.id !== id) return d
      const delta = Math.round((d.saldo - nuevo) * 100) / 100
      if (delta === 0) return d
      return { ...d, saldo: nuevo, abonos: [...d.abonos, { fecha: hoyISO(), monto: delta, tipo: 'ajuste' as const }] }
    }))
  }

  function registrarAbono(id: string, monto: number, fecha: string) {
    setDeudas(prev => prev.map(d => d.id === id
      ? {
          ...d,
          saldo: Math.max(Math.round((d.saldo - monto) * 100) / 100, 0),
          abonos: [...d.abonos, { fecha, monto, tipo: 'abono' as const }],
        }
      : d))
    setAbonando(null)
    setAbonoSugerido(undefined)
  }

  const mensual = ingresoMensual(config)
  const porcentajeIngreso = mensual > 0
    ? (resumen.totalMensual / mensual) * 100
    : 0

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', paddingBottom: 40, background: C.canvas, minHeight: '100vh' }}>

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <div style={{ background: C.canvas, color: C.ink1, padding: '48px 20px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href={INICIO} style={{
            color: C.ink2, textDecoration: 'none', fontSize: 13,
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <Icono nombre="atras" size={15} /> Inicio
          </Link>
          <button
            onClick={() => { setDeudaEditar(undefined); setMostrarForm(true) }}
            style={{
              background: C.hoja, border: `1px solid ${C.linea}`, color: C.ink2,
              borderRadius: 20, padding: '6px 13px 6px 10px',
              fontSize: 12, fontWeight: 600, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 5,
            }}
          >
            <Icono nombre="mas" size={14} /> Nueva deuda
          </button>
        </div>

        <div style={{ marginTop: 18, marginBottom: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: 1.2, color: C.inkHead, textTransform: 'uppercase', marginBottom: 5 }}>
            {deudas.length === 0
              ? 'Sin deudas registradas'
              : `${deudas.length} deuda${deudas.length > 1 ? 's' : ''} · ${fmt(resumen.totalMensual)} al mes`}
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1, color: C.ink1 }}>
            Deudas
          </div>
        </div>

        {/* Progreso global */}
        {deudas.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
              <span style={{ fontSize: 12, color: C.inkHead }}>
                {fmt(resumen.totalPagado)} pagado de {fmt(resumen.totalOriginal)}
              </span>
              <span style={{ fontSize: 13, fontWeight: 800, color: C.okText, ...CIFRAS }}>
                {resumen.porcentajePagado.toFixed(0)}%
              </span>
            </div>
            <div style={{ background: C.pista, borderRadius: 10, height: 8, overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 10, width: `${resumen.porcentajePagado}%`,
                background: C.ok,
                transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
              }} />
            </div>
          </div>
        )}

        {/* Tarjetas */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={{ background: C.hoja, border: `1px solid ${C.linea}`, borderRadius: 16, padding: '14px 16px' }}>
            <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, color: C.inkHead, marginBottom: 6 }}>DEBES EN TOTAL</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.ink1, lineHeight: 1, letterSpacing: -0.5, ...CIFRAS }}>
              {fmt(resumen.totalSaldo)}
            </div>
            <div style={{ fontSize: 10, color: C.ink3, marginTop: 4 }}>saldo pendiente</div>
          </div>

          <div style={{ background: C.hoja, border: `1px solid ${C.linea}`, borderRadius: 16, padding: '14px 16px' }}>
            <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, color: C.inkHead, marginBottom: 6 }}>LIBRE DE DEUDAS</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.okText, lineHeight: 1, letterSpacing: -0.5 }}>
              {resumen.algunaSinFin && !resumen.fechaLibertad ? '—' : fmtMes(resumen.fechaLibertad)}
            </div>
            <div style={{ fontSize: 10, color: C.ink3, marginTop: 4 }}>
              {resumen.mesesMax > 0 ? `en ${fmtDuracion(resumen.mesesMax)}` : 'si sigues así'}
            </div>
          </div>
        </div>

        {/* Píldoras */}
        {deudas.length > 0 && (
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            {[
              { label: 'Al mes', value: fmt(resumen.totalMensual) },
              { label: 'Por quincena', value: fmt(resumen.totalMensual / 2) },
              { label: 'Intereses', value: fmt(resumen.totalIntereses) },
              { label: 'Del ingreso', value: `${porcentajeIngreso.toFixed(0)}%` },
            ].map(({ label, value }) => (
              <div key={label} style={{
                flex: 1, background: C.hoja, borderRadius: 10,
                padding: '7px 6px', textAlign: 'center', border: `1px solid ${C.linea}`,
              }}>
                <div style={{ fontSize: 9, color: C.inkHead, marginBottom: 2 }}>{label}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.ink1, ...CIFRAS }}>{value}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── CONTENIDO ──────────────────────────────────────────────────────── */}
      <div style={{ padding: '14px 14px 0' }}>
        {!loaded ? null : deudas.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: 18, padding: '32px 24px', textAlign: 'center', boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: C.chevron, marginBottom: 14 }}>
              <Icono nombre="tarjeta" size={38} trazo={1.3} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#111', marginBottom: 6 }}>Todavía no hay deudas</div>
            <div style={{ fontSize: 12, color: '#888', lineHeight: 1.6, marginBottom: 18 }}>
              Agrega cuánto debes y cuánto abonas al mes. Te calculo en qué fecha terminas de
              pagar, cuánto vas a pagar en intereses y qué pasa si abonas un poco más.
            </div>
            <button
              onClick={() => { setDeudaEditar(undefined); setMostrarForm(true) }}
              style={{
                padding: '12px 22px', borderRadius: 12, border: 'none',
                background: '#1A1A2E', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}
            >
              + Agregar mi primera deuda
            </button>
          </div>
        ) : (
          <>
            {/* Estrategia sugerida */}
            {deudas.length > 1 && (
              <div style={{ background: '#fff', borderRadius: 18, padding: '14px 16px', marginBottom: 10, boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
                <div style={{ fontSize: 11, color: '#888', fontWeight: 600, marginBottom: 9 }}>ORDEN PARA ATACARLAS</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([
                    { key: null,          label: 'Como están' },
                    { key: 'avalancha',   label: '🔥 Mayor interés' },
                    { key: 'bola_nieve',  label: '⚡ Menor saldo' },
                  ] as const).map(({ key, label }) => (
                    <button
                      key={label}
                      onClick={() => setEstrategia(key)}
                      style={{
                        flex: 1, padding: '8px 4px', borderRadius: 10, border: '1.5px solid',
                        borderColor: estrategia === key ? '#1A1A2E' : '#E8E8E8',
                        background: estrategia === key ? '#1A1A2E' : '#fff',
                        color: estrategia === key ? '#fff' : '#555',
                        fontSize: 11, fontWeight: 600, cursor: 'pointer',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {estrategia && (
                  <div style={{ fontSize: 10, color: '#aaa', marginTop: 7, lineHeight: 1.5 }}>
                    {estrategia === 'avalancha'
                      ? 'Cualquier plata extra va a la primera de la lista: la de mayor interés. Es la que menos intereses te cuesta a la larga.'
                      : 'Cualquier plata extra va a la primera de la lista: la más pequeña. La eliminas rápido y liberas su cuota mensual.'}
                  </div>
                )}
              </div>
            )}

            {listaOrdenada.map(d => (
              <DeudaCard key={d.id} deuda={d} onClick={() => setDetalle(d.id)} />
            ))}

            <button
              onClick={() => { setDeudaEditar(undefined); setMostrarForm(true) }}
              style={{
                width: '100%', padding: '14px', borderRadius: 12, border: '2px dashed #DDD',
                background: '#fff', color: '#555', fontSize: 14, fontWeight: 600,
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                marginBottom: 10,
              }}
            >
              <span style={{ fontSize: 18 }}>+</span> Agregar deuda
            </button>

            <div style={{ fontSize: 10, color: '#bbb', textAlign: 'center', lineHeight: 1.6, padding: '4px 20px 0' }}>
              Las proyecciones asumen que sigues pagando lo mismo cada mes y que no vuelves a
              usar la línea de crédito. Los datos se guardan en este navegador.
            </div>
          </>
        )}
      </div>

      {/* ── SHEETS ─────────────────────────────────────────────────────────── */}
      {deudaDetalle && (
        <DetalleDeuda
          deuda={deudaDetalle}
          onCerrar={() => setDetalle(null)}
          onEditar={() => { setDeudaEditar(deudaDetalle); setMostrarForm(true) }}
          onAbonar={monto => { setAbonoSugerido(monto); setAbonando(deudaDetalle.id) }}
          onAjustarSaldo={saldo => ajustarSaldo(deudaDetalle.id, saldo)}
          onEliminar={() => eliminarDeuda(deudaDetalle.id)}
        />
      )}

      {mostrarForm && (
        <ModalDeuda
          deudaEditar={deudaEditar}
          onGuardar={guardarDeuda}
          onCerrar={() => { setMostrarForm(false); setDeudaEditar(undefined) }}
        />
      )}

      {deudaAbono && (
        <ModalAbono
          deuda={deudaAbono}
          montoInicial={abonoSugerido}
          onGuardar={(monto, fecha) => registrarAbono(deudaAbono.id, monto, fecha)}
          onCerrar={() => { setAbonando(null); setAbonoSugerido(undefined) }}
        />
      )}
    </div>
  )
}
