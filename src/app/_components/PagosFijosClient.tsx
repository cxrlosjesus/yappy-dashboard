'use client'

import Link from 'next/link'
import { useState, useEffect, useMemo, useRef } from 'react'
import type { PagoFijo, PagoFijoCategoria } from '@/types/pagos-fijos'
import type { Deuda } from '@/types/deudas'
import type { CuentaAhorro } from '@/types/ahorros'
import { cuotasDeudasQuincena } from '@/lib/deudas-calc'
import { getNextQuincena, getAllocacion, type DiasQuincena } from '@/lib/quincenas'
import { leerConfig, ingresoDeQuincena, CONFIG_DEFAULT, type Config } from '@/lib/config'

import { INICIO } from '@/lib/modulos'
import { Icono, ICONOS_PAGOS } from './Iconos'
import { C, CATEGORIA_COLOR, CIFRAS } from '@/lib/colores'
import type { Factura } from '@/lib/facturas-queries'
import ResumenFinanciero from './ResumenFinanciero'
import ResumenDeudas from './ResumenDeudas'
import ResumenAhorros from './ResumenAhorros'
import { CUENTAS_AHORRO } from '@/lib/ahorros-data'
import { PAGOS_EJEMPLO } from '@/lib/pagos-fijos-data'

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
const STORAGE_LISTA = 'pagos_fijos_lista'
const STORAGE_DEUDAS = 'deudas_lista'
const STORAGE_AHORROS = 'cuentas_ahorro'

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ── Tipos internos ─────────────────────────────────────────────────────────────

interface ChecklistItem {
  id: string
  nombre: string
  monto: number
  emoji: string
  categoria: PagoFijoCategoria
  nota?: string
  meta?: number
  acumulado?: number
}

// Envoltorio: la lib devuelve las cuotas, aquí solo se les pone la categoría.
function buildItemsDeudas(deudas: Deuda[], quincenaDate: Date, dias: DiasQuincena): ChecklistItem[] {
  return cuotasDeudasQuincena(deudas, quincenaDate, new Date(), dias).map(c => ({
    id: c.id, nombre: c.nombre, monto: c.monto, emoji: c.emoji,
    categoria: 'deuda' as const, nota: c.nota,
  }))
}

function buildItems(pagos: PagoFijo[], quincenaDate: Date, facturas: Factura[], dias: DiasQuincena): ChecklistItem[] {
  const items: ChecklistItem[] = []
  const facturaMap = new Map<string, Factura>()
  for (const f of facturas) {
    if (!facturaMap.has(f.servicio)) facturaMap.set(f.servicio, f)
  }
  for (const p of pagos) {
    if ((p.categoria === 'suscripcion' || p.categoria === 'cargo_bancario') && p.dia_cobro) {
      const factura = facturaMap.get(p.nombre)
      if (factura) {
        const venc = new Date(factura.vencimiento + 'T12:00:00')
        const alloc = getAllocacion(venc.getDate(), factura.monto, quincenaDate, dias)
        if (alloc) {
          items.push({
            id: p.id, nombre: p.nombre, monto: alloc.amount, emoji: p.emoji, categoria: p.categoria,
            nota: `Para cobro del ${alloc.dueDate.getDate()} ${MESES[alloc.dueDate.getMonth()]} · ${factura.mes}`,
          })
        }
      } else {
        const alloc = getAllocacion(p.dia_cobro, p.monto, quincenaDate, dias)
        if (alloc) {
          items.push({
            id: p.id, nombre: p.nombre, monto: alloc.amount, emoji: p.emoji, categoria: p.categoria,
            nota: `Para cobro del ${alloc.dueDate.getDate()} ${MESES[alloc.dueDate.getMonth()]}`,
          })
        }
      }
    } else if (p.categoria !== 'suscripcion' && p.categoria !== 'cargo_bancario') {
      items.push({
        id: p.id, nombre: p.nombre, monto: p.monto, emoji: p.emoji, categoria: p.categoria,
        ...(p.meta !== undefined ? { meta: p.meta } : {}),
        ...(p.acumulado !== undefined ? { acumulado: p.acumulado } : {}),
      })
    }
  }
  return items
}

// ── Config visual ──────────────────────────────────────────────────────────────

const CATEGORIA_CONFIG: Record<PagoFijoCategoria, { label: string; color: string }> = {
  transferencia:  { label: 'Transferencias',   color: CATEGORIA_COLOR.transferencia },
  deuda:          { label: 'Deudas',           color: CATEGORIA_COLOR.deuda },
  ahorro:         { label: 'Ahorro',           color: CATEGORIA_COLOR.ahorro },
  variable:       { label: 'Gastos variables', color: CATEGORIA_COLOR.variable },
  suscripcion:    { label: 'Suscripciones',    color: CATEGORIA_COLOR.suscripcion },
  cargo_bancario: { label: 'Cargos bancarios', color: CATEGORIA_COLOR.cargo_bancario },
}

const ORDEN: PagoFijoCategoria[] = ['transferencia', 'deuda', 'ahorro', 'variable', 'suscripcion', 'cargo_bancario']

// Las deudas se administran en /deudas, no desde el editor de pagos fijos.
const ORDEN_EDITABLE: PagoFijoCategoria[] = ORDEN.filter(c => c !== 'deuda')



// ── Formulario nuevo pago ──────────────────────────────────────────────────────

interface FormNuevoPago {
  nombre: string
  monto: string
  emoji: string
  categoria: PagoFijoCategoria
  dia_cobro: string
  quincenas: string
  meta: string
  acumulado: string
}

function ModalNuevoPago({ onGuardar, onCerrar, pagoEditar }: {
  onGuardar: (p: PagoFijo) => void
  onCerrar: () => void
  pagoEditar?: PagoFijo  // si viene, es modo edición
}) {
  const [form, setForm] = useState<FormNuevoPago>({
    nombre:    pagoEditar?.nombre ?? '',
    monto:     pagoEditar?.monto  ? String(pagoEditar.monto) : '',
    emoji:     pagoEditar?.emoji  ?? 'tarjeta',
    categoria: pagoEditar?.categoria ?? 'variable',
    dia_cobro: pagoEditar?.dia_cobro ? String(pagoEditar.dia_cobro) : '',
    quincenas: pagoEditar?.quincenas_restantes ? String(pagoEditar.quincenas_restantes) : '',
    meta:      pagoEditar?.meta      ? String(pagoEditar.meta)      : '',
    acumulado: pagoEditar?.acumulado ? String(pagoEditar.acumulado) : '',
  })
  const [showEmojis, setShowEmojis] = useState(false)

  const necesitaDia = form.categoria === 'suscripcion' || form.categoria === 'cargo_bancario'

  function guardar() {
    if (!form.nombre.trim() || !form.monto) return
    const monto = parseFloat(form.monto)
    if (isNaN(monto) || monto <= 0) return
    const quincenasNum = form.quincenas ? parseInt(form.quincenas) : undefined
    const metaNum      = form.meta      ? parseFloat(form.meta)      : undefined
    const acumuladoNum = form.acumulado ? parseFloat(form.acumulado) : undefined
    const nuevo: PagoFijo = {
      id: pagoEditar?.id ?? `custom-${Date.now()}`,
      nombre: form.nombre.trim(),
      monto,
      emoji: form.emoji,
      categoria: form.categoria,
      ...(necesitaDia && form.dia_cobro ? { dia_cobro: parseInt(form.dia_cobro) } : {}),
      ...(quincenasNum && quincenasNum > 0 ? { quincenas_restantes: quincenasNum } : {}),
      ...(metaNum      && metaNum > 0      ? { meta: metaNum }           : {}),
      ...(acumuladoNum !== undefined        ? { acumulado: acumuladoNum } : {}),
    }
    onGuardar(nuevo)
  }

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 300 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: '#fff',
        borderRadius: '20px 20px 0 0', padding: '20px 20px 36px',
        zIndex: 400, boxShadow: '0 -4px 30px rgba(0,0,0,0.15)',
        maxHeight: '92vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{pagoEditar ? 'Editar pago' : 'Nuevo pago fijo'}</span>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}><Icono nombre="cerrar" size={17} /></button>
        </div>

        {/* Emoji picker */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>EMOJI</div>
          <button
            onClick={() => setShowEmojis(v => !v)}
            style={{ fontSize: 28, background: C.relleno, border: 'none', borderRadius: 12, padding: '8px 14px', cursor: 'pointer' }}
          >
            <Icono nombre={form.emoji} size={22} />
          </button>
          {showEmojis && (
            <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ICONOS_PAGOS.map(e => (
                <button key={e} onClick={() => { setForm(f => ({ ...f, emoji: e })); setShowEmojis(false) }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: form.emoji === e ? C.ink1 : C.ink3, background: form.emoji === e ? C.linea : C.relleno, border: 'none', borderRadius: 9, padding: '8px', cursor: 'pointer' }}>
                  <Icono nombre={e} size={20} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Nombre */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>NOMBRE</div>
          <input
            value={form.nombre}
            onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
            placeholder="Ej: Gym, Seguro, Netflix..."
            style={{ width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '10px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
          />
        </div>

        {/* Monto */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>MONTO ($)</div>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.monto}
            onChange={e => setForm(f => ({ ...f, monto: e.target.value }))}
            placeholder="0.00"
            style={{ width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '10px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
          />
        </div>

        {/* Categoría */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>CATEGORÍA</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {ORDEN_EDITABLE.map(cat => (
              <button
                key={cat}
                onClick={() => setForm(f => ({ ...f, categoria: cat }))}
                style={{
                  padding: '8px', borderRadius: 8, border: '1.5px solid',
                  borderColor: form.categoria === cat ? CATEGORIA_CONFIG[cat].color : C.linea,
                  background: form.categoria === cat ? CATEGORIA_CONFIG[cat].color + '15' : '#fff',
                  color: form.categoria === cat ? CATEGORIA_CONFIG[cat].color : C.ink2,
                  fontSize: 12, fontWeight: 600, cursor: 'pointer',
                }}
              >
                {CATEGORIA_CONFIG[cat].label}
              </button>
            ))}
          </div>
        </div>

        {/* Día de cobro (solo suscripcion/cargo_bancario) */}
        {necesitaDia && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>DÍA DE COBRO (del mes)</div>
            <input
              type="number"
              min="1"
              max="31"
              value={form.dia_cobro}
              onChange={e => setForm(f => ({ ...f, dia_cobro: e.target.value }))}
              placeholder="Ej: 15"
              style={{ width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '10px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
        )}

        {/* Meta de ahorro (solo categoría ahorro) */}
        {form.categoria === 'ahorro' && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>META DE AHORRO (opcional)</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: C.ink3, marginBottom: 3 }}>Meta ($)</div>
                <input
                  type="number" min="0" step="1"
                  value={form.meta}
                  onChange={e => setForm(f => ({ ...f, meta: e.target.value }))}
                  placeholder="1000"
                  style={{ width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '9px 10px', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: C.ink3, marginBottom: 3 }}>Llevas ($)</div>
                <input
                  type="number" min="0" step="1"
                  value={form.acumulado}
                  onChange={e => setForm(f => ({ ...f, acumulado: e.target.value }))}
                  placeholder="385"
                  style={{ width: '100%', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '9px 10px', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Duración */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>DURACIÓN</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {['', '1', '2', '3', '6'].map(v => (
              <button
                key={v}
                onClick={() => setForm(f => ({ ...f, quincenas: v }))}
                style={{
                  flex: 1, padding: '8px 4px', borderRadius: 8, border: '1.5px solid',
                  borderColor: form.quincenas === v ? C.acento : C.linea,
                  background: form.quincenas === v ? C.acento : '#fff',
                  color: form.quincenas === v ? '#fff' : C.ink2,
                  fontSize: 11, fontWeight: 600, cursor: 'pointer',
                }}
              >
                {v === '' ? 'Fijo' : `${v}Q`}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 10, color: C.ink3, marginTop: 4 }}>
            {form.quincenas ? `Se elimina automáticamente después de ${form.quincenas} quincena(s)` : 'Pago permanente'}
          </div>
        </div>

        <button
          onClick={guardar}
          disabled={!form.nombre.trim() || !form.monto}
          style={{
            width: '100%', padding: '14px', borderRadius: 12, border: 'none',
            background: form.nombre.trim() && form.monto ? C.acento : C.linea,
            color: form.nombre.trim() && form.monto ? '#fff' : C.ink3,
            fontSize: 14, fontWeight: 700, cursor: form.nombre.trim() && form.monto ? 'pointer' : 'default',
          }}
        >
          {pagoEditar ? 'Guardar cambios' : 'Agregar pago'}
        </button>
      </div>
    </>
  )
}

// ── Vista edición: lista completa de pagos ─────────────────────────────────────

function VistaEdicion({ pagos, onEliminar, onAgregar, onEditar, onCerrar }: {
  pagos: PagoFijo[]
  onEliminar: (id: string) => void
  onAgregar: () => void
  onEditar: (p: PagoFijo) => void
  onCerrar: () => void
}) {
  const [confirmando, setConfirmando] = useState<string | null>(null)

  function handleEliminar(id: string) {
    if (confirmando === id) {
      onEliminar(id)
      setConfirmando(null)
    } else {
      setConfirmando(id)
      setTimeout(() => setConfirmando(null), 3000)
    }
  }

  const porCategoria = useMemo(() => {
    const map = new Map<PagoFijoCategoria, PagoFijo[]>()
    for (const cat of ORDEN) map.set(cat, [])
    for (const p of pagos) map.get(p.categoria)?.push(p)
    return map
  }, [pagos])

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', paddingBottom: 40 }}>
      {/* Header edición */}
      <div style={{ background: C.canvas, color: C.ink1, padding: '48px 20px 22px' }}>
        <button onClick={onCerrar} style={{
          background: 'none', border: 'none', color: C.ink2, fontSize: 13,
          cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 5,
        }}>
          <Icono nombre="atras" size={15} /> Volver
        </button>
        <div style={{ fontSize: 24, fontWeight: 800, marginTop: 10, letterSpacing: -0.5 }}>Editar pagos fijos</div>
        <div style={{ fontSize: 13, color: C.inkHead, marginTop: 4 }}>{pagos.length} pagos configurados</div>
      </div>

      <div style={{ padding: '16px 16px 0' }}>
        {ORDEN.map(cat => {
          const items = porCategoria.get(cat) ?? []
          if (items.length === 0) return null
          const config = CATEGORIA_CONFIG[cat]
          return (
            <div key={cat} style={{ background: '#fff', borderRadius: 16, padding: '14px 16px', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: config.color, display: 'inline-block' }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: C.ink2 }}>{config.label}</span>
              </div>
              {items.map(p => (
                <div key={p.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '11px 0', borderBottom: '0.5px solid #f0f0f0',
                }}>
                  <span style={{ color: C.ink2, display: 'flex' }}><Icono nombre={p.emoji} size={19} /></span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 500, color: C.ink1 }}>{p.nombre}</span>
                      {p.quincenas_restantes !== undefined && (
                        <span style={{
                          fontSize: 10, fontWeight: 700, background: '#FDF3DC', color: '#8A5A00',
                          borderRadius: 4, padding: '1px 5px',
                        }}>
                          {p.quincenas_restantes}Q
                        </span>
                      )}
                    </div>
                    {p.dia_cobro && (
                      <div style={{ fontSize: 11, color: C.ink3 }}>Cobra el día {p.dia_cobro}</div>
                    )}
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 700, color: C.ink1 }}>{fmt(p.monto)}</span>
                  <button
                    onClick={() => onEditar(p)}
                    style={{
                      width: 28, height: 28, borderRadius: '50%', border: 'none',
                      background: '#EAF1FC', color: CATEGORIA_COLOR.transferencia, fontSize: 13,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icono nombre="lapiz" size={15} />
                  </button>
                  {confirmando === p.id ? (
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      <button onClick={() => handleEliminar(p.id)} style={{ background: C.malText, color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                        Eliminar
                      </button>
                      <button onClick={() => setConfirmando(null)} style={{ background: C.relleno, color: C.ink2, border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11, cursor: 'pointer' }}>
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleEliminar(p.id)}
                      style={{
                        width: 28, height: 28, borderRadius: '50%', border: 'none',
                        background: '#FBE7E5', color: C.malText, fontSize: 14,
                        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icono nombre="cerrar" size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        })}

        {/* Botón agregar */}
        <button
          onClick={onAgregar}
          style={{
            width: '100%', padding: '14px', borderRadius: 12, border: '2px dashed #DDD',
            background: '#fff', color: C.ink2, fontSize: 14, fontWeight: 600,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}
        >
          <span style={{ fontSize: 18 }}>+</span> Agregar pago fijo
        </button>
      </div>
    </div>
  )
}

// ── Componentes checklist ──────────────────────────────────────────────────────

// El icono ES la casilla: al marcar se vuelve un círculo verde con un check.
// Evita tener dos columnas de iconos compitiendo en cada fila.
function PagoItem({ item, checked, onToggle }: {
  item: ChecklistItem
  checked: boolean
  onToggle: () => void
}) {
  return (
    <div
      onClick={onToggle}
      style={{
        display: 'flex', alignItems: 'center', gap: 13,
        padding: '12px 0', cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <div style={{
        width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: checked ? C.ok : C.relleno,
        color: checked ? C.onDark : C.ink2,
        transition: 'background 0.2s ease, color 0.2s ease',
      }}>
        <Icono nombre={checked ? 'check' : item.emoji} size={checked ? 15 : 18} trazo={checked ? 2.2 : 1.7} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 14, fontWeight: 500,
          color: checked ? C.ink3 : C.ink1,
          textDecoration: checked ? 'line-through' : 'none',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          transition: 'color 0.2s ease',
        }}>
          {item.nombre}
        </div>
        {/* La nota desaparece al marcar: ya no hay nada que decidir */}
        {item.nota && !checked && (
          <div style={{
            fontSize: 11, color: C.ink3, marginTop: 2,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {item.nota}
          </div>
        )}
      </div>

      <span style={{
        fontSize: 14, fontWeight: 600, flexShrink: 0, letterSpacing: -0.2, ...CIFRAS,
        color: checked ? C.ink3 : C.ink1,
        transition: 'color 0.2s ease',
      }}>
        {fmt(item.monto)}
      </span>
    </div>
  )
}

function Seccion({ categoria, items, checked, onToggle, colapsada, onToggleColapso, primera }: {
  categoria: PagoFijoCategoria
  items: ChecklistItem[]
  checked: Set<string>
  onToggle: (id: string) => void
  colapsada: boolean
  onToggleColapso: () => void
  primera: boolean
}) {
  if (items.length === 0) return null
  const config = CATEGORIA_CONFIG[categoria]
  const total = items.reduce((s, i) => s + i.monto, 0)
  const nPagados = items.filter(i => checked.has(i.id)).length
  const listo = nPagados === items.length

  return (
    <div style={{ borderTop: primera ? 'none' : `1px solid ${C.linea}` }}>
      {/* Cabecera: nombre, cuántos llevas, total. Nada más. */}
      <div
        onClick={onToggleColapso}
        style={{
          display: 'flex', alignItems: 'center', gap: 9,
          padding: '15px 18px', cursor: 'pointer',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <span style={{
          width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
          background: listo ? C.linea : config.color,
          transition: 'background 0.25s ease',
        }} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 7 }}>
          <span style={{
            fontSize: 13, fontWeight: 600,
            color: listo ? C.ink3 : C.ink2,
            transition: 'color 0.25s ease',
          }}>
            {config.label}
          </span>
          <span style={{ fontSize: 11, color: listo ? C.okText : C.ink3, display: 'flex', alignItems: 'center' }}>
            {listo ? <Icono nombre="check" size={13} trazo={2.2} /> : `${nPagados}/${items.length}`}
          </span>
        </span>
        <span style={{
          fontSize: 13, fontWeight: 600, letterSpacing: -0.2, ...CIFRAS,
          color: listo ? C.ink3 : C.ink1,
          transition: 'color 0.25s ease',
        }}>
          {fmt(total)}
        </span>
        <span style={{
          fontSize: 9, color: C.chevron, flexShrink: 0,
          transform: colapsada ? 'rotate(-90deg)' : 'rotate(0deg)',
          transition: 'transform 0.2s', display: 'inline-block',
        }}>
          ▼
        </span>
      </div>

      {/* Contenido plegable */}
      <div style={{
        overflow: 'hidden',
        maxHeight: colapsada ? 0 : 3000,
        opacity: colapsada ? 0 : 1,
        transition: 'max-height 0.3s ease, opacity 0.2s ease',
      }}>
        <div style={{ padding: '0 18px 10px' }}>
          {items.map(i => (
            <div key={i.id}>
              <PagoItem item={i} checked={checked.has(i.id)} onToggle={() => onToggle(i.id)} />
              {/* Meta de ahorro */}
              {i.meta !== undefined && i.acumulado !== undefined && (
                <div style={{ padding: '0 0 12px 45px' }}>
                  <div style={{ background: C.relleno, borderRadius: 6, height: 4, overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: 6,
                      background: i.acumulado >= i.meta ? C.ok : CATEGORIA_COLOR.ahorro,
                      width: `${Math.min((i.acumulado / i.meta) * 100, 100)}%`,
                      transition: 'width 0.4s ease',
                    }} />
                  </div>
                  <div style={{ fontSize: 10, color: C.ink3, marginTop: 5 }}>
                    {i.acumulado >= i.meta
                      ? 'Meta alcanzada'
                      : `${fmt(i.acumulado)} de ${fmt(i.meta)} · faltan ${fmt(i.meta - i.acumulado)}`}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Página principal ───────────────────────────────────────────────────────────

export default function PagosFijosClient({ pagos: pagosIniciales, facturas }: { pagos: PagoFijo[]; facturas: Factura[] }) {
  // Ajustes: en qué días cae la quincena y cuánto entra. Se leen tras montar
  // (localStorage no existe en el servidor) y se reescuchan por si se editan
  // en otra pestaña.
  const [config, setConfig] = useState<Config>(CONFIG_DEFAULT)
  useEffect(() => {
    setConfig(leerConfig())
    const alCambiar = () => setConfig(leerConfig())
    window.addEventListener('storage', alCambiar)
    return () => window.removeEventListener('storage', alCambiar)
  }, [])
  const dias = config.dias_quincena

  const quincenaDate = useMemo(() => getNextQuincena(new Date(), dias), [dias])
  const ingresoQuincenal = ingresoDeQuincena(config, quincenaDate)
  const quincenaId   = `${quincenaDate.getFullYear()}-${quincenaDate.getMonth() + 1}-${quincenaDate.getDate()}`
  const storageKey   = `checklist_${quincenaId}`
  const quincenaLabel = `${quincenaDate.getDate()} ${MESES[quincenaDate.getMonth()]} ${quincenaDate.getFullYear()}`

  // Lista editable de pagos (inicializa desde localStorage o desde props)
  const [pagos, setPagos] = useState<PagoFijo[]>(pagosIniciales)
  const [listaLoaded, setListaLoaded] = useState(false)

  // Deudas: se administran en /deudas, aquí solo se leen para el checklist
  const [deudas, setDeudas] = useState<Deuda[]>([])

  // Cuentas de ahorro: se administran en /ahorros. Son la fuente de verdad
  // del saldo y la meta que el checklist pinta bajo cada ítem de ahorro.
  const [cuentas, setCuentas] = useState<CuentaAhorro[]>(CUENTAS_AHORRO)

  // Modo edición
  const [editando, setEditando] = useState(false)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [pagoEditar, setPagoEditar] = useState<PagoFijo | undefined>(undefined)

  // Secciones colapsadas
  // Los cargos del banco arrancan plegados: son automáticos y suman centavos
  const [colapsadas, setColapsadas] = useState<Set<PagoFijoCategoria>>(new Set<PagoFijoCategoria>(['cargo_bancario']))
  function toggleColapso(cat: PagoFijoCategoria) {
    setColapsadas(prev => {
      const next = new Set(prev)
      next.has(cat) ? next.delete(cat) : next.add(cat)
      return next
    })
  }

  // Checklist
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [loaded, setLoaded] = useState(false)

  // Barra compacta al hacer scroll y resumen financiero plegable
  const [scrolled, setScrolled] = useState(false)
  const [verResumen, setVerResumen] = useState(false)

  // Toast
  const [toast, setToast] = useState<{ nombre: string; pagado: number; sobra: number } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Mostrar la barra compacta cuando el header sale de pantalla
  useEffect(() => {
    function onScroll() { setScrolled(window.scrollY > 250) }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Cargar lista y checklist desde localStorage
  useEffect(() => {
    try {
      let savedLista = localStorage.getItem(STORAGE_LISTA)

      // Migración: la semilla dejó de traer los pagos del primer usuario. Quien
      // ya venía usando la app (tiene checklists guardados) pero nunca entró a
      // editar, se quedaría sin lista — a ese se le escribe la de antes una vez.
      // Un navegador nuevo no tiene checklists y arranca vacío, como debe ser.
      if (!savedLista) {
        const yaUsaba = Object.keys(localStorage).some(k => k.startsWith('checklist_'))
        if (yaUsaba) {
          savedLista = JSON.stringify(PAGOS_EJEMPLO)
          localStorage.setItem(STORAGE_LISTA, savedLista)
        }
      }

      if (savedLista) {
        let lista: PagoFijo[] = JSON.parse(savedLista)

        // Decrementar gastos temporales si la quincena cambió
        const ultimaQuincenaKey = 'ultima_quincena'
        const ultimaQuincena = localStorage.getItem(ultimaQuincenaKey)
        if (ultimaQuincena && ultimaQuincena !== quincenaId) {
          // Nueva quincena: decrementar y eliminar los que llegan a 0
          lista = lista
            .map(p => p.quincenas_restantes !== undefined
              ? { ...p, quincenas_restantes: p.quincenas_restantes - 1 }
              : p
            )
            .filter(p => p.quincenas_restantes === undefined || p.quincenas_restantes > 0)
          localStorage.setItem(STORAGE_LISTA, JSON.stringify(lista))
        }
        localStorage.setItem(ultimaQuincenaKey, quincenaId)
        setPagos(lista)
      }
    } catch {}
    setListaLoaded(true)

    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) setChecked(new Set(JSON.parse(saved)))
    } catch {}
    setLoaded(true)
  }, [storageKey, quincenaId])

  // Cargar deudas. Se releen si otra pestaña las modifica, para que agregar una
  // deuda en /deudas se refleje aquí sin recargar a mano.
  useEffect(() => {
    function cargarDeudas() {
      try {
        const saved = localStorage.getItem(STORAGE_DEUDAS)
        const lista: Deuda[] = saved ? JSON.parse(saved) : []
        setDeudas(lista.map(d => ({ ...d, abonos: d.abonos ?? [] })))
      } catch {}
    }
    cargarDeudas()

    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_DEUDAS) cargarDeudas()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Cargar cuentas de ahorro, con la misma resincronización entre pestañas.
  useEffect(() => {
    function cargarCuentas() {
      try {
        const saved = localStorage.getItem(STORAGE_AHORROS)
        const lista: CuentaAhorro[] = saved ? JSON.parse(saved) : CUENTAS_AHORRO
        setCuentas(lista.map(c => ({ ...c, aportes: c.aportes ?? [] })))
      } catch { setCuentas(CUENTAS_AHORRO) }
    }
    cargarCuentas()

    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_AHORROS) cargarCuentas()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Persistir lista cuando cambia. Ojo: solo `pagos`, nunca las deudas —
  // si entraran aquí quedarían duplicadas en la lista editable.
  useEffect(() => {
    if (!listaLoaded) return
    localStorage.setItem(STORAGE_LISTA, JSON.stringify(pagos))
  }, [pagos, listaLoaded])

  // Persistir checklist cuando cambia
  useEffect(() => {
    if (!loaded) return
    localStorage.setItem(storageKey, JSON.stringify(Array.from(checked)))
  }, [checked, storageKey, loaded])

  function toggle(id: string) {
    const estaba = checked.has(id)
    const next = new Set(checked)
    if (estaba) next.delete(id); else next.add(id)
    setChecked(next)

    if (estaba) return   // al desmarcar no hay toast ni plegado

    const item = items.find(i => i.id === id)
    if (!item) return

    const nuevoPagado = items.filter(i => next.has(i.id)).reduce((s, i) => s + i.monto, 0)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ nombre: item.nombre, pagado: nuevoPagado, sobra: ingresoQuincenal - nuevoPagado })
    toastTimer.current = setTimeout(() => setToast(null), 3500)

    // Al completar una sección se pliega sola, para ir acortando la lista.
    // Solo en el momento de completarla: si la vuelves a abrir, se queda abierta.
    const hermanos = items.filter(i => i.categoria === item.categoria)
    if (hermanos.every(i => next.has(i.id))) {
      setColapsadas(prev => new Set(prev).add(item.categoria))
    }
  }

  function eliminarPago(id: string) {
    setPagos(prev => prev.filter(p => p.id !== id))
    setChecked(prev => { const next = new Set(prev); next.delete(id); return next })
  }

  function agregarPago(nuevo: PagoFijo) {
    if (pagoEditar) {
      // Modo edición: reemplaza el pago existente
      setPagos(prev => prev.map(p => p.id === nuevo.id ? nuevo : p))
    } else {
      setPagos(prev => [...prev, nuevo])
    }
    setMostrarForm(false)
    setPagoEditar(undefined)
  }

  function abrirEditar(p: PagoFijo) {
    setPagoEditar(p)
    setMostrarForm(true)
  }

  const items = useMemo(() => {
    const base = [
      ...buildItems(pagos, quincenaDate, facturas, dias),
      ...buildItemsDeudas(deudas, quincenaDate, dias),
    ]
    // El saldo real de la cuenta pisa el `acumulado` que venía escrito a mano
    // en pagos-fijos-data. Enlazan por id (ahorro-bg, ahorro-banistmo…).
    const porId = new Map(cuentas.map(c => [c.id, c]))
    return base.map(i => {
      if (i.categoria !== 'ahorro') return i
      const c = porId.get(i.id)
      return c ? { ...i, meta: c.meta, acumulado: c.saldo } : i
    })
  }, [pagos, quincenaDate, facturas, deudas, cuentas, dias])

  // El resumen financiero y el chat necesitan ver las deudas como un pago más
  // de la quincena (monto ya prorrateado), sin tocar la lista editable.
  const pagosConDeudas = useMemo<PagoFijo[]>(() => [
    ...pagos,
    ...deudas.filter(d => d.saldo > 0).map(d => ({
      id: d.id,
      nombre: d.nombre,
      monto: Math.min(d.pago_mensual / 2, d.saldo),
      emoji: d.emoji,
      categoria: 'deuda' as const,
    })),
  ], [pagos, deudas])
  const totalGeneral = useMemo(() => items.reduce((s, i) => s + i.monto, 0), [items])
  const totalPagado  = useMemo(() => items.filter(i => checked.has(i.id)).reduce((s, i) => s + i.monto, 0), [items, checked])
  const porcentaje   = totalGeneral > 0 ? (totalPagado / totalGeneral) * 100 : 0
  const itemsPagados = useMemo(() => items.filter(i => checked.has(i.id)).length, [items, checked])
  const completo     = items.length > 0 && itemsPagados === items.length
  const enMano       = ingresoQuincenal - totalPagado
  const alTerminar   = ingresoQuincenal - totalGeneral

  const porCategoria = useMemo(() => {
    const map = new Map<PagoFijoCategoria, ChecklistItem[]>()
    for (const cat of ORDEN) map.set(cat, [])
    for (const item of items) map.get(item.categoria)!.push(item)
    return map
  }, [items])

  // Solo las categorías con ítems: definen los separadores de la hoja
  const categoriasVisibles = useMemo(
    () => ORDEN.filter(cat => (porCategoria.get(cat)?.length ?? 0) > 0),
    [porCategoria],
  )

  // Vista edición
  if (editando) {
    return (
      <>
        <VistaEdicion
          pagos={pagos}
          onEliminar={eliminarPago}
          onAgregar={() => { setPagoEditar(undefined); setMostrarForm(true) }}
          onEditar={abrirEditar}
          onCerrar={() => setEditando(false)}
        />
        {mostrarForm && (
          <ModalNuevoPago
            onGuardar={agregarPago}
            onCerrar={() => { setMostrarForm(false); setPagoEditar(undefined) }}
            pagoEditar={pagoEditar}
          />
        )}
      </>
    )
  }

  // Vista checklist
  return (
    <div style={{ maxWidth: 480, margin: '0 auto', paddingBottom: 40, background: C.canvas, minHeight: '100vh' }}>

      {/* ── BARRA COMPACTA (aparece al bajar) ─────────────────────────────── */}
      <div style={{
        position: 'fixed', top: 0, left: '50%', zIndex: 80,
        width: '100%', maxWidth: 480,
        background: 'rgba(244,246,249,0.92)', backdropFilter: 'blur(16px)',
        borderBottom: `1px solid ${C.linea}`,
        padding: '11px 18px',
        paddingTop: 'calc(11px + env(safe-area-inset-top))',
        color: C.ink1,
        display: 'flex', alignItems: 'center', gap: 12,
        opacity: scrolled ? 1 : 0,
        pointerEvents: scrolled ? 'auto' : 'none',
        transform: scrolled ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(-110%)',
        transition: 'opacity 0.22s ease, transform 0.28s cubic-bezier(0.4,0,0.2,1)',
      }}>
        <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: -0.5, flexShrink: 0, ...CIFRAS }}>
          {fmt(enMano)}
        </span>
        <div style={{ flex: 1, background: C.pista, borderRadius: 8, height: 4, overflow: 'hidden' }}>
          <div style={{
            height: '100%', borderRadius: 8, width: `${porcentaje}%`,
            background: completo ? C.ok : C.ink1,
            transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
          }} />
        </div>
        <span style={{ flexShrink: 0, fontSize: 11, color: completo ? C.okText : C.inkHead, display: 'flex', alignItems: 'center' }}>
          {completo ? <Icono nombre="check" size={13} trazo={2.2} /> : `${itemsPagados}/${items.length}`}
        </span>
      </div>

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <div style={{
        background: C.canvas,
        color: C.ink1,
        padding: '48px 22px 26px',
      }}>
        {/* Nav */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href={INICIO} style={{
            color: C.ink2, textDecoration: 'none', fontSize: 13,
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <Icono nombre="atras" size={15} /> Inicio
          </Link>
          <button
            onClick={() => setEditando(true)}
            style={{
              background: 'none', border: 'none', padding: 0,
              color: C.ink2, fontSize: 13, cursor: 'pointer',
            }}
          >
            Editar
          </button>
        </div>

        {/* Un solo número, y una línea que lo explica */}
        <div style={{ marginTop: 30 }}>
          <div style={{ fontSize: 12, color: C.inkHead }}>
            En mano · quincena del {quincenaLabel}
          </div>
          <div style={{
            fontSize: 46, fontWeight: 800, letterSpacing: -2, ...CIFRAS,
            lineHeight: 1.05, marginTop: 6,
          }}>
            {fmt(enMano)}
          </div>
          <div style={{ fontSize: 13, color: C.ink2, marginTop: 8 }}>
            {ingresoQuincenal <= 0 ? (
              <>pon cuánto entra por quincena en <Link href={INICIO} style={{ color: C.ink1, fontWeight: 600 }}>Ajustes</Link></>
            ) : alTerminar >= 0 ? (
              <>te sobran <b style={{ color: C.okText, fontWeight: 600 }}>{fmt(alTerminar)}</b> si pagas todo</>
            ) : (
              <>te faltan <b style={{ color: C.malText, fontWeight: 600 }}>{fmt(Math.abs(alTerminar))}</b> para cubrir la quincena</>
            )}
          </div>
        </div>

        {/* Progreso: la barra dice el porcentaje, el texto dice lo que falta */}
        <div style={{ marginTop: 26 }}>
          <div style={{ background: C.pista, borderRadius: 10, height: 5, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 10, width: `${porcentaje}%`,
              background: completo ? C.ok : C.ink1,
              transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
            }} />
          </div>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            fontSize: 11, color: C.inkHead, marginTop: 9,
          }}>
            <span>
              {completo ? 'Todo pagado' : `faltan ${fmt(totalGeneral - totalPagado)}`}
            </span>
            <span>{itemsPagados} de {items.length}</span>
          </div>
        </div>
      </div>

      {/* ── CHECKLIST: una sola hoja ───────────────────────────────────────── */}
      <div style={{ padding: '16px 14px 0' }}>
        <div style={{
          background: C.hoja, borderRadius: 20, overflow: 'hidden',
          boxShadow: '0 1px 10px rgba(16,24,40,0.04)',
        }}>
          {items.length === 0 && (
            <div style={{ padding: '34px 24px', textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center', color: C.chevron, marginBottom: 14 }}>
                <Icono nombre="lista" size={38} trazo={1.3} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.ink1, marginBottom: 6 }}>
                Todavía no hay pagos
              </div>
              <div style={{ fontSize: 12, color: C.ink3, lineHeight: 1.6, marginBottom: 18 }}>
                Agrega lo que pagas cada quincena — alquiler, suscripciones, súper — y
                te llevo la cuenta de lo que va pagado y lo que te queda en mano.
              </div>
              <button
                onClick={() => setEditando(true)}
                style={{
                  padding: '12px 22px', borderRadius: 12, border: 'none',
                  background: C.acento, color: C.onDark, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}
              >
                Agregar mi primer pago
              </button>
            </div>
          )}

          {categoriasVisibles.map((cat, i) => (
            <div key={cat}>
              <Seccion
                categoria={cat}
                items={porCategoria.get(cat)!}
                checked={checked}
                onToggle={toggle}
                colapsada={colapsadas.has(cat)}
                onToggleColapso={() => toggleColapso(cat)}
                primera={i === 0}
              />
              {/* El contexto que el checklist no puede dar, pegado a su sección */}
              {cat === 'ahorro' && <ResumenAhorros cuentas={cuentas} />}
              {cat === 'deuda'  && <ResumenDeudas deudas={deudas} />}
            </div>
          ))}
          {/* Si la sección no existe, la invitación va al final de la hoja */}
          {!categoriasVisibles.includes('ahorro') && <ResumenAhorros cuentas={cuentas} />}
          {!categoriasVisibles.includes('deuda')  && <ResumenDeudas deudas={deudas} />}
        </div>

        {/* Resumen financiero: consulta, no acción */}
        <button
          onClick={() => setVerResumen(v => !v)}
          style={{
            width: '100%', background: 'none', border: 'none',
            padding: '16px 4px', marginTop: 4, cursor: 'pointer',
            display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6,
            color: C.ink3, fontSize: 12,
          }}
        >
          {verResumen ? 'Ocultar resumen financiero' : 'Ver resumen financiero'}
          <span style={{
            fontSize: 9, display: 'inline-block',
            transform: verResumen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s',
          }}>▼</span>
        </button>
      </div>

      {/* ── TOAST ──────────────────────────────────────────────────────────── */}
      <style>{`
        @keyframes toastIn { from { transform: translateY(16px) translateX(-50%); opacity: 0 } to { transform: translateY(0) translateX(-50%); opacity: 1 } }
      `}</style>
      {toast && (
        <div style={{
          position: 'fixed', bottom: 90, left: '50%', transform: 'translateX(-50%)',
          width: 'calc(100% - 28px)', maxWidth: 452,
          background: C.acento,
          border: '1px solid rgba(91,227,168,0.22)',
          color: '#fff', borderRadius: 18, padding: '13px 16px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.35), 0 0 0 1px rgba(74,232,162,0.1)',
          zIndex: 90, animation: 'toastIn 0.3s cubic-bezier(0.34,1.56,0.64,1)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{
            width: 38, height: 38, borderRadius: 12, flexShrink: 0,
            background: C.ok,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: C.onDark,
          }}><Icono nombre="check" size={19} trazo={2.2} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>
              {toast.nombre} pagado
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <span style={{ fontSize: 11, opacity: 0.55 }}>
                Pagado <span style={{ color: C.okText, fontWeight: 700, opacity: 1 }}>{fmt(toast.pagado)}</span>
              </span>
              <span style={{ fontSize: 11, opacity: 0.55 }}>
                En mano <span style={{ color: C.okText, fontWeight: 700, opacity: 1 }}>{fmt(toast.sobra)}</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {verResumen && (
        <ResumenFinanciero
          pagos={pagosConDeudas}
          ingresoQuincenal={ingresoQuincenal}
          quincenaActualKey={quincenaId}
          totalItems={items.length}
        />
      )}

      {/* El chat asesor está escondido: `/api/chat-pagos` sigue detrás del
          middleware y además gasta créditos de Groq, así que no puede quedar
          al alcance de una página sin contraseña. Para devolverlo: volver a
          proteger las páginas y descomentar esto.

          <ChatPagos
            pagos={pagosConDeudas}
            quincenaLabel={quincenaLabel}
            totalQuincena={totalGeneral}
            checkedIds={Array.from(checked)}
            ingresoQuincenal={ingresoQuincenal}
          /> */}
    </div>
  )
}
