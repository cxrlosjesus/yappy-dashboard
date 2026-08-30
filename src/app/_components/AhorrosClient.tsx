'use client'

import Link from 'next/link'
import { useState, useEffect, useMemo } from 'react'
import type { CuentaAhorro } from '@/types/ahorros'
import { proyectarAhorro, agruparPorBanco, resumenAhorros } from '@/lib/ahorros-calc'
import { leerConfig } from '@/lib/config'
import { CUENTAS_AHORRO, CUENTAS_EJEMPLO } from '@/lib/ahorros-data'
import { C, CATEGORIA_COLOR, CIFRAS } from '@/lib/colores'
import { INICIO } from '@/lib/modulos'
import { Icono, ICONOS_AHORROS } from './Iconos'

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
export const STORAGE_AHORROS = 'cuentas_ahorro'

const AQUA = CATEGORIA_COLOR.ahorro

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtMes(d: Date | null) {
  return d ? `${MESES[d.getMonth()]} ${d.getFullYear()}` : '—'
}
function fmtFecha(d: Date | null) {
  return d ? `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}` : '—'
}
function hoyISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}



// ── Formulario ─────────────────────────────────────────────────────────────────

function ModalCuenta({ cuentaEditar, bancosExistentes, onGuardar, onCerrar }: {
  cuentaEditar?: CuentaAhorro
  bancosExistentes: string[]
  onGuardar: (c: CuentaAhorro) => void
  onCerrar: () => void
}) {
  const [banco, setBanco]     = useState(cuentaEditar?.banco ?? '')
  const [alias, setAlias]     = useState(cuentaEditar?.alias ?? '')
  const [emoji, setEmoji]     = useState(cuentaEditar?.emoji ?? 'banco')
  const [saldo, setSaldo]     = useState(cuentaEditar ? String(cuentaEditar.saldo) : '')
  const [meta, setMeta]       = useState(cuentaEditar?.meta ? String(cuentaEditar.meta) : '')
  const [aporte, setAporte]   = useState(cuentaEditar ? String(cuentaEditar.aporte_quincenal) : '')
  const [verEmojis, setVerEmojis] = useState(false)

  const saldoNum  = parseFloat(saldo) || 0
  const metaNum   = parseFloat(meta) || 0
  const aporteNum = parseFloat(aporte) || 0
  const valido    = banco.trim() !== '' && saldo !== ''

  const preview = useMemo(() => {
    if (!valido || metaNum <= 0) return null
    return proyectarAhorro({
      id: 'p', banco, emoji, saldo: saldoNum, meta: metaNum,
      aporte_quincenal: aporteNum, creada: hoyISO(), aportes: [],
    })
  }, [valido, banco, emoji, saldoNum, metaNum, aporteNum])

  const label = { fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 } as const
  const input = {
    width: '100%', border: `1.5px solid ${C.linea}`, borderRadius: 10,
    padding: '10px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box' as const,
    color: C.ink1,
  }

  function guardar() {
    if (!valido) return
    onGuardar({
      id: cuentaEditar?.id ?? `ahorro-${Date.now()}`,
      banco: banco.trim(),
      ...(alias.trim() ? { alias: alias.trim() } : {}),
      emoji,
      saldo: saldoNum,
      ...(metaNum > 0 ? { meta: metaNum } : {}),
      aporte_quincenal: aporteNum,
      creada: cuentaEditar?.creada ?? hoyISO(),
      aportes: cuentaEditar?.aportes ?? [],
    })
  }

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 300 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: C.hoja,
        borderRadius: '20px 20px 0 0', padding: '20px 20px 36px', zIndex: 400,
        maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 -4px 30px rgba(0,0,0,0.15)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: C.ink1 }}>
            {cuentaEditar ? 'Editar cuenta' : 'Nueva cuenta de ahorro'}
          </span>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}><Icono nombre="cerrar" size={17} /></button>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={label}>EMOJI</div>
          <button onClick={() => setVerEmojis(v => !v)}
            style={{ fontSize: 28, background: C.relleno, border: 'none', borderRadius: 12, padding: '8px 14px', cursor: 'pointer' }}>
            <Icono nombre={emoji} size={22} />
          </button>
          {verEmojis && (
            <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ICONOS_AHORROS.map(e => (
                <button key={e} onClick={() => { setEmoji(e); setVerEmojis(false) }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: emoji === e ? C.ink1 : C.ink3, background: emoji === e ? C.linea : C.relleno, border: 'none', borderRadius: 9, padding: '8px', cursor: 'pointer' }}>
                  <Icono nombre={e} size={20} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={label}>BANCO</div>
          <input value={banco} onChange={e => setBanco(e.target.value)} placeholder="Banco General" style={input} />
          {bancosExistentes.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
              {bancosExistentes.map(b => (
                <button key={b} onClick={() => setBanco(b)}
                  style={{
                    background: banco === b ? AQUA + '1F' : C.relleno, border: 'none', borderRadius: 20,
                    padding: '4px 11px', fontSize: 11, color: banco === b ? C.okText : C.ink3, cursor: 'pointer',
                  }}>
                  {b}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={label}>NOMBRE DE LA CUENTA (opcional)</div>
          <input value={alias} onChange={e => setAlias(e.target.value)} placeholder="Fondo de emergencia, viaje…" style={input} />
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={label}>SALDO ACTUAL ($)</div>
            <input type="number" min="0" step="0.01" value={saldo} onChange={e => setSaldo(e.target.value)} placeholder="565.00" style={input} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={label}>APORTE POR QUINCENA ($)</div>
            <input type="number" min="0" step="0.01" value={aporte} onChange={e => setAporte(e.target.value)} placeholder="65.00" style={input} />
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={label}>META ($, opcional)</div>
          <input type="number" min="0" step="1" value={meta} onChange={e => setMeta(e.target.value)} placeholder="1440" style={input} />
        </div>

        {preview && (
          <div style={{
            background: preview.nuncaLlega ? '#FBE7E5' : '#E7F5EF',
            borderRadius: 12, padding: '12px 14px', marginBottom: 16,
          }}>
            {preview.alcanzada ? (
              <div style={{ fontSize: 13, fontWeight: 700, color: C.okText }}>Meta alcanzada</div>
            ) : preview.nuncaLlega ? (
              <div style={{ fontSize: 12, color: C.malText, lineHeight: 1.5 }}>
                Te faltan {fmt(preview.faltante)}, pero sin aporte por quincena esta cuenta no avanza.
              </div>
            ) : (
              <>
                <div style={{ fontSize: 15, fontWeight: 800, color: C.okText, ...CIFRAS }}>
                  Llegas en {fmtMes(preview.fechaMeta)}
                </div>
                <div style={{ fontSize: 11, color: C.ink3, marginTop: 3 }}>
                  {preview.quincenas} quincenas · te faltan {fmt(preview.faltante)}
                </div>
              </>
            )}
          </div>
        )}

        <button onClick={guardar} disabled={!valido}
          style={{
            width: '100%', padding: '14px', borderRadius: 12, border: 'none',
            background: valido ? C.acento : C.linea, color: valido ? '#fff' : C.ink3,
            fontSize: 14, fontWeight: 700, cursor: valido ? 'pointer' : 'default',
          }}>
          {cuentaEditar ? 'Guardar cambios' : 'Agregar cuenta'}
        </button>
      </div>
    </>
  )
}

// ── Modal aporte / retiro ──────────────────────────────────────────────────────

function ModalAporte({ cuenta, onGuardar, onCerrar }: {
  cuenta: CuentaAhorro
  onGuardar: (monto: number, fecha: string) => void
  onCerrar: () => void
}) {
  const [monto, setMonto] = useState(String(cuenta.aporte_quincenal || ''))
  const [fecha, setFecha] = useState(hoyISO())
  const [retiro, setRetiro] = useState(false)

  const n = parseFloat(monto) || 0
  const delta = retiro ? -n : n
  const valido = n > 0
  const nuevoSaldo = Math.max(Math.round((cuenta.saldo + delta) * 100) / 100, 0)

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 500 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: C.hoja,
        borderRadius: '20px 20px 0 0', padding: '20px 20px 36px', zIndex: 600,
        boxShadow: '0 -4px 30px rgba(0,0,0,0.15)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: C.ink1, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icono nombre={cuenta.emoji} size={19} /> {cuenta.banco}
          </span>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}><Icono nombre="cerrar" size={17} /></button>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {[['Aporte', false], ['Retiro', true]].map(([txt, esRetiro]) => (
            <button key={txt as string} onClick={() => setRetiro(esRetiro as boolean)}
              style={{
                flex: 1, padding: '9px', borderRadius: 10, border: '1.5px solid',
                borderColor: retiro === esRetiro ? C.acento : C.linea,
                background: retiro === esRetiro ? C.acento : C.hoja,
                color: retiro === esRetiro ? '#fff' : C.ink2,
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
              }}>
              {txt as string}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>MONTO ($)</div>
        <input type="number" min="0" step="0.01" value={monto} onChange={e => setMonto(e.target.value)}
          style={{
            width: '100%', border: `1.5px solid ${C.linea}`, borderRadius: 10, padding: '12px',
            fontSize: 18, fontWeight: 700, outline: 'none', boxSizing: 'border-box', marginBottom: 14,
            color: C.ink1, ...CIFRAS,
          }} />

        <div style={{ fontSize: 11, color: C.ink3, marginBottom: 6, fontWeight: 600 }}>FECHA</div>
        <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
          style={{
            width: '100%', border: `1.5px solid ${C.linea}`, borderRadius: 10, padding: '10px 12px',
            fontSize: 14, outline: 'none', boxSizing: 'border-box', marginBottom: 16, color: C.ink1,
          }} />

        <div style={{ background: C.canvas, borderRadius: 12, padding: '12px 14px', marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, color: C.ink3 }}>Saldo después</span>
          <span style={{ fontSize: 14, fontWeight: 800, color: C.ink1, ...CIFRAS }}>{fmt(nuevoSaldo)}</span>
        </div>

        <button onClick={() => { if (valido) onGuardar(delta, fecha) }} disabled={!valido}
          style={{
            width: '100%', padding: '14px', borderRadius: 12, border: 'none',
            background: valido ? C.ok : C.linea, color: valido ? '#fff' : C.ink3,
            fontSize: 14, fontWeight: 700, cursor: valido ? 'pointer' : 'default',
          }}>
          {retiro ? 'Registrar retiro' : 'Registrar aporte'}
        </button>
      </div>
    </>
  )
}

// ── Detalle ────────────────────────────────────────────────────────────────────

function DetalleCuenta({ cuenta, onCerrar, onEditar, onAportar, onEliminar }: {
  cuenta: CuentaAhorro
  onCerrar: () => void
  onEditar: () => void
  onAportar: () => void
  onEliminar: () => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  const p = useMemo(() => proyectarAhorro(cuenta, new Date(), leerConfig().dias_quincena), [cuenta])

  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 200 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, background: C.canvas,
        borderRadius: '22px 22px 0 0', zIndex: 300, maxHeight: '92vh', overflowY: 'auto',
        boxShadow: '0 -4px 30px rgba(0,0,0,0.18)',
      }}>
        <div style={{
          background: C.canvas,
          color: C.ink1, padding: '20px 20px 24px', borderRadius: '22px 22px 0 0',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ color: C.ink2, display: 'flex' }}><Icono nombre={cuenta.emoji} size={24} /></span>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{cuenta.banco}</div>
                <div style={{ fontSize: 11, color: C.inkHead, marginTop: 2 }}>
                  {cuenta.alias ? `${cuenta.alias} · ` : ''}{fmt(cuenta.aporte_quincenal)} por quincena
                </div>
              </div>
            </div>
            <button onClick={onCerrar} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.chevron, padding: 4 }}><Icono nombre="cerrar" size={17} /></button>
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 11, color: C.inkHead }}>Saldo actual</div>
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1.4, marginTop: 3, ...CIFRAS }}>{fmt(cuenta.saldo)}</div>
          </div>

          {!p.sinMeta && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.ink2, marginBottom: 6 }}>
                <span>{p.porcentaje.toFixed(0)}% de {fmt(cuenta.meta!)}</span>
                <span>{p.alcanzada ? 'meta alcanzada' : `faltan ${fmt(p.faltante)}`}</span>
              </div>
              <div style={{ background: C.pista, borderRadius: 10, height: 7, overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 10, width: `${p.porcentaje}%`,
                  background: C.ok, transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
                }} />
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: '14px 14px 32px' }}>
          {!p.sinMeta && !p.alcanzada && (
            <div style={{ background: C.hoja, borderRadius: 18, padding: 16, marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: C.ink3, fontWeight: 600, marginBottom: 10 }}>
                APORTANDO {fmt(cuenta.aporte_quincenal)} CADA QUINCENA
              </div>
              {p.nuncaLlega ? (
                <div style={{ fontSize: 12, color: C.malText, lineHeight: 1.5 }}>
                  Sin aporte por quincena esta cuenta no avanza hacia la meta.
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 24, fontWeight: 800, color: AQUA, letterSpacing: -0.5, ...CIFRAS }}>
                    {fmtMes(p.fechaMeta)}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
                    {[
                      { l: 'Quincenas', v: String(p.quincenas) },
                      { l: 'Fecha exacta', v: fmtFecha(p.fechaMeta) },
                    ].map(({ l, v }) => (
                      <div key={l} style={{ background: C.relleno, borderRadius: 12, padding: '10px 12px' }}>
                        <div style={{ fontSize: 10, color: C.ink3, marginBottom: 3 }}>{l}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: C.ink1, ...CIFRAS }}>{v}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {cuenta.aportes.length > 0 && (
            <div style={{ background: C.hoja, borderRadius: 18, padding: 16, marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: C.ink3, fontWeight: 600, marginBottom: 10 }}>
                MOVIMIENTOS ({cuenta.aportes.length})
              </div>
              {[...cuenta.aportes].reverse().slice(0, 10).map((a, i) => (
                <div key={`${a.fecha}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: `0.5px solid ${C.linea}`, fontSize: 12 }}>
                  <span style={{ color: C.ink3 }}>{fmtFecha(new Date(a.fecha + 'T12:00:00'))}</span>
                  <span style={{ fontWeight: 700, color: a.monto >= 0 ? C.okText : C.malText, ...CIFRAS }}>
                    {a.monto >= 0 ? '+' : '−'}{fmt(Math.abs(a.monto))}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button onClick={onAportar}
            style={{ width: '100%', padding: 14, borderRadius: 14, border: 'none', background: C.ok, color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', marginBottom: 8 }}>
            Registrar aporte o retiro
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onEditar}
              style={{ flex: 1, padding: 12, borderRadius: 12, border: `1.5px solid ${C.linea}`, background: C.hoja, color: C.ink2, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              Editar
            </button>
            <button
              onClick={() => { if (confirmar) onEliminar(); else { setConfirmar(true); setTimeout(() => setConfirmar(false), 3000) } }}
              style={{
                flex: 1, padding: 12, borderRadius: 12, border: 'none',
                background: confirmar ? C.malText : '#FBE7E5',
                color: confirmar ? '#fff' : C.malText,
                fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}>
              {confirmar ? '¿Seguro?' : 'Eliminar'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ── Página ─────────────────────────────────────────────────────────────────────

export default function AhorrosClient() {
  // Sembradas de entrada: el efecto las reemplaza con lo que haya en
  // localStorage. Igual que hace `pagos` en PagosFijosClient.
  const [cuentas, setCuentas] = useState<CuentaAhorro[]>([])
  const [loaded, setLoaded]   = useState(false)
  const [detalle, setDetalle] = useState<string | null>(null)
  const [aportando, setAportando] = useState<string | null>(null)
  const [form, setForm]       = useState(false)
  const [editar, setEditar]   = useState<CuentaAhorro | undefined>(undefined)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AHORROS)
      // Quien ya venía usando la app (tiene checklists guardados) conserva las
      // cuentas que traía la semilla; un navegador nuevo arranca sin ninguna.
      const yaUsaba = Object.keys(localStorage).some(k => k.startsWith('checklist_'))
      const lista: CuentaAhorro[] = saved
        ? JSON.parse(saved)
        : (yaUsaba ? CUENTAS_EJEMPLO : CUENTAS_AHORRO)
      setCuentas(lista.map(c => ({ ...c, aportes: c.aportes ?? [] })))
    } catch {
      setCuentas(CUENTAS_AHORRO)
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    localStorage.setItem(STORAGE_AHORROS, JSON.stringify(cuentas))
  }, [cuentas, loaded])

  const resumen = useMemo(() => resumenAhorros(cuentas), [cuentas])
  const grupos  = useMemo(() => agruparPorBanco(cuentas), [cuentas])
  const bancos  = useMemo(() => [...new Set(cuentas.map(c => c.banco))], [cuentas])

  const cuentaDetalle = cuentas.find(c => c.id === detalle)
  const cuentaAporte  = cuentas.find(c => c.id === aportando)

  function guardar(c: CuentaAhorro) {
    setCuentas(prev => prev.some(x => x.id === c.id) ? prev.map(x => x.id === c.id ? c : x) : [...prev, c])
    setForm(false); setEditar(undefined)
  }
  function eliminar(id: string) {
    setCuentas(prev => prev.filter(c => c.id !== id)); setDetalle(null)
  }
  function registrar(id: string, delta: number, fecha: string) {
    setCuentas(prev => prev.map(c => c.id === id
      ? { ...c, saldo: Math.max(Math.round((c.saldo + delta) * 100) / 100, 0), aportes: [...c.aportes, { fecha, monto: delta }] }
      : c))
    setAportando(null)
  }

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', paddingBottom: 40, background: C.canvas, minHeight: '100vh' }}>

      {/* Header */}
      <div style={{
        background: C.canvas,
        color: C.ink1, padding: '48px 22px 26px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href={INICIO} style={{ color: C.ink2, textDecoration: 'none', fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icono nombre="atras" size={15} /> Inicio
          </Link>
          <button onClick={() => { setEditar(undefined); setForm(true) }}
            style={{ background: 'none', border: 'none', padding: 0, color: C.ink2, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icono nombre="mas" size={14} /> Nueva cuenta
          </button>
        </div>

        <div style={{ marginTop: 30 }}>
          <div style={{ fontSize: 12, color: C.inkHead }}>
            Ahorrado · {resumen.cuentas} cuenta{resumen.cuentas === 1 ? '' : 's'} en {resumen.bancos} banco{resumen.bancos === 1 ? '' : 's'}
          </div>
          <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05, marginTop: 6, ...CIFRAS }}>
            {fmt(resumen.totalSaldo)}
          </div>
          {resumen.totalMeta > 0 && (
            <div style={{ fontSize: 13, color: C.ink2, marginTop: 8 }}>
              de <b style={{ color: C.okText, fontWeight: 600 }}>{fmt(resumen.totalMeta)}</b> en metas
              {resumen.fechaUltimaMeta && <> · completas en {fmtMes(resumen.fechaUltimaMeta)}</>}
            </div>
          )}
        </div>

        {resumen.totalMeta > 0 && (
          <div style={{ marginTop: 26 }}>
            <div style={{ background: C.pista, borderRadius: 10, height: 5, overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 10, width: `${resumen.porcentaje}%`,
                background: C.ok, transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
              }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.inkHead, marginTop: 9 }}>
              <span>{fmt(resumen.totalAporteQuincenal)} por quincena</span>
              <span>{resumen.porcentaje.toFixed(0)}%</span>
            </div>
          </div>
        )}
      </div>

      {/* Cuentas agrupadas por banco */}
      <div style={{ padding: '16px 14px 0' }}>
        {cuentas.length === 0 ? (
          <div style={{ background: C.hoja, borderRadius: 20, padding: '32px 24px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: C.chevron, marginBottom: 14 }}>
              <Icono nombre="banco" size={38} trazo={1.3} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.ink1, marginBottom: 6 }}>Sin cuentas todavía</div>
            <div style={{ fontSize: 12, color: C.ink3, lineHeight: 1.6, marginBottom: 18 }}>
              Agrega tus cuentas de ahorro por banco y te llevo el saldo, la meta
              y en qué quincena la alcanzas.
            </div>
            <button onClick={() => { setEditar(undefined); setForm(true) }}
              style={{ padding: '12px 22px', borderRadius: 12, border: 'none', background: C.acento, color: C.onDark, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              + Agregar mi primera cuenta
            </button>
          </div>
        ) : (
          <>
            {grupos.map(g => (
              <div key={g.banco} style={{
                background: C.hoja, borderRadius: 20, overflow: 'hidden', marginBottom: 10,
                boxShadow: '0 1px 10px rgba(16,24,40,0.04)',
              }}>
                {/* Cabecera del banco */}
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
                  padding: '15px 18px 12px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: C.ink1 }}>{g.banco}</span>
                    <span style={{ fontSize: 11, color: C.ink3 }}>
                      {g.cuentas.length} cuenta{g.cuentas.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <span style={{ fontSize: 15, fontWeight: 800, color: C.ink1, letterSpacing: -0.3, ...CIFRAS }}>
                    {fmt(g.saldo)}
                  </span>
                </div>

                {g.cuentas.map(c => {
                  const p = proyectarAhorro(c, new Date(), leerConfig().dias_quincena)
                  return (
                    <div key={c.id} onClick={() => setDetalle(c.id)}
                      style={{
                        padding: '12px 18px 14px', borderTop: `1px solid ${C.linea}`,
                        cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
                      }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                          background: C.relleno, display: 'flex', alignItems: 'center',
                          justifyContent: 'center', fontSize: 16,
                        }}>
                          <Icono nombre={c.emoji} size={19} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 500, color: C.ink1 }}>
                            {c.alias || 'Ahorro'}
                          </div>
                          <div style={{ fontSize: 11, color: C.ink3, marginTop: 2 }}>
                            {c.aporte_quincenal > 0 ? `${fmt(c.aporte_quincenal)} por quincena` : 'sin aporte fijo'}
                            {!p.sinMeta && !p.alcanzada && !p.nuncaLlega && ` · meta ${fmtMes(p.fechaMeta)}`}
                            {p.alcanzada && ' · meta alcanzada'}
                          </div>
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 600, color: C.ink1, ...CIFRAS }}>{fmt(c.saldo)}</span>
                      </div>

                      {!p.sinMeta && (
                        <div style={{ marginTop: 10, marginLeft: 44 }}>
                          <div style={{ background: C.relleno, borderRadius: 6, height: 4, overflow: 'hidden' }}>
                            <div style={{
                              height: '100%', borderRadius: 6, width: `${p.porcentaje}%`,
                              background: p.alcanzada ? C.ok : AQUA,
                              transition: 'width 0.4s ease',
                            }} />
                          </div>
                          <div style={{ fontSize: 10, color: C.ink3, marginTop: 5 }}>
                            {p.porcentaje.toFixed(0)}% de {fmt(c.meta!)}
                            {!p.alcanzada && ` · faltan ${fmt(p.faltante)}`}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}

            <button onClick={() => { setEditar(undefined); setForm(true) }}
              style={{
                width: '100%', padding: 14, borderRadius: 12, border: `2px dashed ${C.linea}`,
                background: C.hoja, color: C.ink2, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                marginBottom: 10,
              }}>
              + Agregar cuenta
            </button>

            <div style={{ fontSize: 10, color: C.chevron, textAlign: 'center', lineHeight: 1.6, padding: '4px 20px 0' }}>
              Las proyecciones asumen que aportas lo mismo cada quincena.
              Los datos se guardan en este navegador.
            </div>
          </>
        )}
      </div>

      {cuentaDetalle && (
        <DetalleCuenta
          cuenta={cuentaDetalle}
          onCerrar={() => setDetalle(null)}
          onEditar={() => { setEditar(cuentaDetalle); setForm(true) }}
          onAportar={() => setAportando(cuentaDetalle.id)}
          onEliminar={() => eliminar(cuentaDetalle.id)}
        />
      )}
      {form && (
        <ModalCuenta
          cuentaEditar={editar}
          bancosExistentes={bancos}
          onGuardar={guardar}
          onCerrar={() => { setForm(false); setEditar(undefined) }}
        />
      )}
      {cuentaAporte && (
        <ModalAporte
          cuenta={cuentaAporte}
          onGuardar={(m, f) => registrar(cuentaAporte.id, m, f)}
          onCerrar={() => setAportando(null)}
        />
      )}
    </div>
  )
}
