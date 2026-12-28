'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CategoriaGasto, CategoriasManuales, EstadoCuenta } from '@/types/gastos-banco'
import {
  analizar, categoriaDe, leerCategorias, leerEstados,
  CATEGORIAS, LIMITE_CHICA, STORAGE_CATEGORIAS, STORAGE_ESTADOS,
  type AnalisisGastos,
} from '@/lib/gastos-calc'
import { INICIO } from '@/lib/modulos'
import { C, CIFRAS } from '@/lib/colores'
import { Icono } from './Iconos'

// Un solo color de barra: aquí el largo es el dato y el nombre va escrito al
// lado, así que pintar cada categoría distinta no agregaría información.
const BARRA = '#2a78d6'

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

const fmt = (n: number) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtMes = (p: string) => `${MESES[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`
const fmtDia = (f: string) => `${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`
const veces = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

const hoja = {
  background: C.hoja, borderRadius: 20, overflow: 'hidden', marginBottom: 10,
  boxShadow: '0 1px 10px rgba(16,24,40,0.04)',
} as const
const botonPlano = {
  background: 'none', border: 'none', padding: 0, font: 'inherit',
  color: 'inherit', cursor: 'pointer', textAlign: 'left',
  WebkitTapHighlightColor: 'transparent',
} as const

function Seccion({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <section style={hoja}>
      <div style={{ padding: '16px 18px 12px' }}>
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: C.ink1 }}>{titulo}</h2>
        {nota && <div style={{ fontSize: 12, color: C.ink3, marginTop: 3, lineHeight: 1.45 }}>{nota}</div>}
      </div>
      {children}
    </section>
  )
}

// ── Lo que se nota ────────────────────────────────────────────────────────────

// Solo hechos que salen del estado de cuenta. Cada uno aparece si aplica.
function hallazgos(a: AnalisisGastos): { icono: string; titulo: string; texto: string }[] {
  const lista: { icono: string; titulo: string; texto: string }[] = []

  if (a.recargas.veces >= 10) {
    lista.push({
      icono: 'abonar',
      titulo: `Recargaste la cuenta ${a.recargas.veces} veces`,
      texto: `Casi siempre de a poco: la mitad de los traspasos fue de ${fmt(a.recargas.mediana)} o menos.`
        + (a.diasEnCero > 0 ? ` Aun así cerró ${veces(a.diasEnCero, 'día', 'días')} con menos de $5.` : ''),
    })
  }
  if (a.dias.length > 7 && a.tresDias.pct >= 30) {
    lista.push({
      icono: 'calendario',
      titulo: `Tres días se llevaron el ${a.tresDias.pct.toFixed(0)}%`,
      texto: `Sumaron ${fmt(a.tresDias.total)}. El gasto viene por golpes, no parejo.`,
    })
  }
  if (a.compras.chicas >= 5) {
    const pct = (a.compras.totalChicas / a.total) * 100
    lista.push({
      icono: 'carrito',
      titulo: `${a.compras.chicas} de ${a.compras.veces} compras fueron de menos de $${LIMITE_CHICA}`,
      texto: `Juntas suman ${fmt(a.compras.totalChicas)}, el ${pct.toFixed(0)}% de lo que salió.`
        + (pct < 25 ? ' Son muchas, pero no son las que más pesan.' : ''),
    })
  }
  if (a.efectivo.veces > 0) {
    lista.push({
      icono: 'billete',
      titulo: `${fmt(a.efectivo.total)} en efectivo sin rastro`,
      texto: `${veces(a.efectivo.veces, 'retiro', 'retiros')}; el banco no sabe en qué se fue.`
        + (a.efectivo.vecesComision > 0 ? ` Sacar en cajeros de otros bancos te costó ${fmt(a.efectivo.comision)}.` : ''),
    })
  }
  return lista
}

// ── Gráfica por día ───────────────────────────────────────────────────────────

function GraficaDias({ analisis }: { analisis: AnalisisGastos }) {
  const { dias } = analisis
  const max = Math.max(...dias.map(d => d.total), 1)
  const [sel, setSel] = useState(() => dias.findIndex(d => d.total === max))
  const dia = dias[sel] ?? dias[0]
  const ALTO = 120

  return (
    <div style={{ padding: '0 18px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', height: ALTO, borderBottom: `1px solid ${C.pista}` }}>
        {dias.map((d, i) => (
          <button
            key={d.fecha}
            onClick={() => setSel(i)}
            onMouseEnter={() => setSel(i)}
            onFocus={() => setSel(i)}
            aria-label={`${fmtDia(d.fecha)}: ${fmt(d.total)}`}
            aria-pressed={i === sel}
            style={{
              ...botonPlano, flex: 1, minWidth: 0, height: '100%',
              display: 'flex', alignItems: 'flex-end', padding: '0 1px',
            }}
          >
            <span style={{
              display: 'block', width: '100%', borderRadius: '4px 4px 0 0',
              height: d.total > 0 ? Math.max((d.total / max) * (ALTO - 6), 2) : 0,
              background: BARRA, opacity: i === sel ? 1 : 0.42,
            }} />
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', marginTop: 5 }} aria-hidden="true">
        {dias.map((d, i) => (
          <span key={d.fecha} style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}>
            {i % 5 === 0 && (
              <span style={{ fontSize: 11, color: C.ink3, whiteSpace: 'nowrap', ...CIFRAS }}>{Number(d.fecha.slice(8))}</span>
            )}
          </span>
        ))}
      </div>

      <div style={{ background: C.canvas, borderRadius: 12, padding: '12px 14px', marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: C.ink1 }}>
          <span>{fmtDia(dia.fecha)}</span>
          <span style={CIFRAS}>{fmt(dia.total)}</span>
        </div>
        {dia.movimientos.length === 0 && (
          <div style={{ fontSize: 12, color: C.ink3, marginTop: 6 }}>Sin gastos ese día.</div>
        )}
        {[...dia.movimientos].sort((a, b) => a.monto - b.monto).map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, color: C.ink2, marginTop: 7 }}>
            <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.comercio}</span>
            <span style={CIFRAS}>{fmt(-m.monto)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Cambiar la categoría de un comercio ───────────────────────────────────────

function HojaCategoria({ comercio, actual, onElegir, onCerrar }: {
  comercio: string
  actual: CategoriaGasto
  onElegir: (c: CategoriaGasto) => void
  onCerrar: () => void
}) {
  return (
    <>
      <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(10,16,36,0.35)', zIndex: 300 }} />
      <div role="dialog" aria-label={`Categoría de ${comercio}`} style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480, boxSizing: 'border-box', background: C.hoja,
        borderRadius: '20px 20px 0 0', padding: '20px 20px 34px', zIndex: 400,
        boxShadow: '0 -4px 30px rgba(10,16,36,0.18)', maxHeight: '88vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: C.ink1, overflowWrap: 'anywhere' }}>{comercio}</div>
            <div style={{ fontSize: 12, color: C.ink3, marginTop: 3 }}>¿Qué es? Lo recordaré en todos los meses.</div>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" style={{ ...botonPlano, color: C.chevron, padding: 4 }}>
            <Icono nombre="cerrar" size={17} />
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 18 }}>
          {(Object.keys(CATEGORIAS) as CategoriaGasto[]).map(c => (
            <button key={c} onClick={() => onElegir(c)} aria-pressed={c === actual} style={{
              display: 'flex', alignItems: 'center', gap: 9, padding: '12px 11px', minHeight: 46,
              borderRadius: 12, cursor: 'pointer', fontSize: 12.5, fontWeight: 600, textAlign: 'left',
              border: `1.5px solid ${c === actual ? C.acento : C.linea}`,
              background: c === actual ? C.acento : C.hoja,
              color: c === actual ? C.onDark : C.ink2,
            }}>
              <Icono nombre={CATEGORIAS[c].icono} size={17} /> {CATEGORIAS[c].nombre}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

// ── Página ────────────────────────────────────────────────────────────────────

export default function GastosBancoClient() {
  const [estados, setEstados]     = useState<EstadoCuenta[]>([])
  const [manuales, setManuales]   = useState<CategoriasManuales>({})
  const [periodo, setPeriodo]     = useState('')
  const [abierta, setAbierta]     = useState<CategoriaGasto | null>(null)
  const [editando, setEditando]   = useState<string | null>(null)
  const [error, setError]         = useState('')
  const [leyendo, setLeyendo]     = useState(false)
  const [borrar, setBorrar]       = useState(false)
  const [listo, setListo]         = useState(false)
  const archivo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const guardados = leerEstados().sort((a, b) => b.periodo.localeCompare(a.periodo))
    setEstados(guardados)
    setManuales(leerCategorias())
    setPeriodo(guardados[0]?.periodo ?? '')
    setListo(true)
  }, [])

  function guardarEstados(lista: EstadoCuenta[]) {
    setEstados(lista)
    try {
      localStorage.setItem(STORAGE_ESTADOS, JSON.stringify(lista))
    } catch {
      setError('Puedes verlo ahora, pero el navegador no dejó guardarlo. Libera espacio y súbelo otra vez.')
    }
  }

  async function subir(file: File | undefined) {
    if (!file) return
    setLeyendo(true)
    setError('')
    try {
      const { parseEstadoCuenta } = await import('@/lib/estado-cuenta-parser')
      const nuevo = parseEstadoCuenta(new Uint8Array(await file.arrayBuffer()))
      guardarEstados([nuevo, ...estados.filter(e => e.periodo !== nuevo.periodo)]
        .sort((a, b) => b.periodo.localeCompare(a.periodo)))
      setPeriodo(nuevo.periodo)
      setAbierta(null)
      setBorrar(false)
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'No pude leer ese archivo.')
    } finally {
      setLeyendo(false)
      if (archivo.current) archivo.current.value = ''
    }
  }

  function clasificar(comercio: string, categoria: CategoriaGasto) {
    const nuevas = { ...manuales, [comercio]: categoria }
    setManuales(nuevas)
    try { localStorage.setItem(STORAGE_CATEGORIAS, JSON.stringify(nuevas)) } catch {}
    setEditando(null)
  }

  function eliminar() {
    if (!borrar) { setBorrar(true); return }
    const quedan = estados.filter(e => e.periodo !== periodo)
    guardarEstados(quedan)
    setPeriodo(quedan[0]?.periodo ?? '')
    setBorrar(false)
  }

  const i        = estados.findIndex(e => e.periodo === periodo)
  const estado   = estados[i]
  const analisis = useMemo(() => estado ? analizar(estado, manuales) : null, [estado, manuales])
  const previo   = useMemo(() => estados[i + 1] && i >= 0 ? analizar(estados[i + 1], manuales) : null, [estados, i, manuales])
  const notas    = analisis ? hallazgos(analisis) : []
  const maxCat   = analisis?.categorias[0]?.total ?? 1
  const cambio   = analisis && previo ? analisis.total - previo.total : 0

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', paddingBottom: 40, background: C.canvas, minHeight: '100vh' }}>
      <input ref={archivo} type="file" hidden
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={e => subir(e.target.files?.[0])} />

      {/* Header */}
      <div style={{ color: C.ink1, padding: '48px 22px 22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href={INICIO} style={{ color: C.ink2, textDecoration: 'none', fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icono nombre="atras" size={15} /> Inicio
          </Link>
          {estado && (
            <button onClick={() => archivo.current?.click()} disabled={leyendo}
              style={{ ...botonPlano, color: C.ink2, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Icono nombre="mas" size={14} /> {leyendo ? 'Leyendo…' : 'Subir otro mes'}
            </button>
          )}
        </div>

        {analisis && (
          <div style={{ marginTop: 30 }}>
            <div style={{ fontSize: 12, color: C.inkHead }}>Gastado en {fmtMes(periodo)}</div>
            <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05, marginTop: 6 }}>
              {fmt(analisis.total)}
            </div>
            <div style={{ fontSize: 13, color: C.ink2, marginTop: 8, lineHeight: 1.5 }}>
              {fmt(analisis.porDia)} al día en promedio
              {previo && <> · {fmt(Math.abs(cambio))} {cambio >= 0 ? 'más' : 'menos'} que en {fmtMes(estados[i + 1].periodo)}</>}
            </div>
          </div>
        )}

        {estados.length > 1 && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginTop: 20 }}>
            {estados.map(e => (
              <button key={e.periodo} onClick={() => { setPeriodo(e.periodo); setAbierta(null); setBorrar(false) }}
                aria-pressed={e.periodo === periodo}
                style={{
                  flexShrink: 0, padding: '9px 14px', borderRadius: 11, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                  border: `1px solid ${e.periodo === periodo ? C.acento : C.linea}`,
                  background: e.periodo === periodo ? C.acento : C.hoja,
                  color: e.periodo === periodo ? C.onDark : C.ink2,
                }}>
                {fmtMes(e.periodo)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: '0 14px' }}>
        {error && (
          <div role="alert" style={{ ...hoja, padding: '14px 18px', display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.5, color: C.malText }}>
            <Icono nombre="alerta" size={18} /> <span>{error}</span>
          </div>
        )}
        {estado && !estado.cuadra && (
          <div style={{ ...hoja, padding: '14px 18px', display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.5, color: C.warnText }}>
            <Icono nombre="alerta" size={18} />
            <span>Los saldos del archivo no cuadran con los movimientos. Puede faltar alguna fila, así que toma los totales con cuidado.</span>
          </div>
        )}

        {listo && !estado && (
          <div style={{ ...hoja, padding: '32px 24px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: C.chevron, marginBottom: 14 }}>
              <Icono nombre="grafico" size={38} trazo={1.3} />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: C.ink1, marginBottom: 6 }}>¿En qué se te va la plata?</div>
            <div style={{ fontSize: 13, color: C.ink3, lineHeight: 1.6, marginBottom: 18 }}>
              Descarga tu estado de cuenta en Excel desde Banco General y súbelo aquí.
              Se lee en este navegador: el archivo no se envía a ningún lado.
            </div>
            <button onClick={() => archivo.current?.click()} disabled={leyendo}
              style={{ padding: '14px 22px', borderRadius: 12, border: 'none', background: C.acento, color: C.onDark, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
              {leyendo ? 'Leyendo…' : 'Subir estado de cuenta'}
            </button>
          </div>
        )}

        {analisis && (
          <>
            {notas.length > 0 && (
              <Seccion titulo="Lo que se nota">
                {notas.map(n => (
                  <div key={n.titulo} style={{ display: 'flex', gap: 13, padding: '13px 18px', borderTop: `1px solid ${C.linea}` }}>
                    <span style={{ color: C.ink2, marginTop: 1 }}><Icono nombre={n.icono} size={19} /></span>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: C.ink1, lineHeight: 1.35 }}>{n.titulo}</div>
                      <div style={{ fontSize: 12.5, color: C.ink3, marginTop: 3, lineHeight: 1.5 }}>{n.texto}</div>
                    </div>
                  </div>
                ))}
              </Seccion>
            )}

            <Seccion titulo="En qué se fue" nota="Toca una categoría para ver los comercios, y un comercio para cambiarlo de categoría.">
              {analisis.categorias.map(c => {
                const abierto = abierta === c.categoria
                const antes   = previo?.categorias.find(p => p.categoria === c.categoria)?.total ?? 0
                return (
                  <div key={c.categoria} style={{ borderTop: `1px solid ${C.linea}` }}>
                    <button onClick={() => setAbierta(abierto ? null : c.categoria)} aria-expanded={abierto}
                      style={{ ...botonPlano, display: 'flex', width: '100%', boxSizing: 'border-box', gap: 12, padding: '12px 18px', alignItems: 'center' }}>
                      <span style={{ color: C.ink2 }}><Icono nombre={CATEGORIAS[c.categoria].icono} size={19} /></span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, color: C.ink1 }}>
                          <span style={{ fontWeight: 500 }}>{CATEGORIAS[c.categoria].nombre}</span>
                          <span style={{ fontWeight: 700, ...CIFRAS }}>{fmt(c.total)}</span>
                        </span>
                        <span style={{ display: 'block', height: 6, marginTop: 7 }}>
                          <span style={{ display: 'block', height: '100%', width: `${(c.total / maxCat) * 100}%`, minWidth: 2, background: BARRA, borderRadius: '0 4px 4px 0' }} />
                        </span>
                        <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: C.ink3, marginTop: 6 }}>
                          <span>{veces(c.veces, 'vez', 'veces')}{previo && ` · antes ${fmt(antes)}`}</span>
                          <span style={CIFRAS}>{c.pct < 1 ? '<1' : c.pct.toFixed(0)}%</span>
                        </span>
                      </span>
                      <span style={{ color: C.chevron, transform: abierto ? 'rotate(90deg)' : 'none' }}><Icono nombre="chevron" size={14} /></span>
                    </button>
                    {abierto && (
                      <div style={{ padding: '0 18px 10px 49px' }}>
                        {c.comercios.map(x => (
                          <button key={x.comercio} onClick={() => setEditando(x.comercio)}
                            aria-label={`${x.comercio}, ${fmt(x.total)}. Cambiar categoría`}
                            style={{ ...botonPlano, display: 'flex', width: '100%', gap: 10, padding: '10px 0', fontSize: 12.5, color: C.ink2, alignItems: 'center' }}>
                            <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                              {x.comercio}{x.veces > 1 && <span style={{ color: C.ink3 }}> ×{x.veces}</span>}
                            </span>
                            <span style={CIFRAS}>{fmt(x.total)}</span>
                            <span style={{ color: C.chevron }}><Icono nombre="lapiz" size={14} /></span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </Seccion>

            <Seccion titulo="Día por día" nota="Según la fecha en que el banco lo registró, que puede ir unos días después de la compra.">
              <GraficaDias key={periodo} analisis={analisis} />
            </Seccion>

            <Seccion titulo="Lo que no conté como gasto" nota="Son traspasos entre tus propias cuentas: la plata sigue siendo tuya.">
              {([['Entró a esta cuenta', analisis.recargas.total], ['Devolviste a otra cuenta', analisis.recargas.devuelto]] as const).map(([t, n]) => (
                <div key={t} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 18px', borderTop: `1px solid ${C.linea}`, fontSize: 13, color: C.ink2 }}>
                  <span>{t}</span><span style={{ fontWeight: 600, color: C.ink1, ...CIFRAS }}>{fmt(n)}</span>
                </div>
              ))}
            </Seccion>

            <button onClick={eliminar} style={{
              ...botonPlano, display: 'block', margin: '8px auto 0', padding: 12, fontSize: 12.5,
              color: borrar ? C.malText : C.ink3, fontWeight: borrar ? 700 : 400,
            }}>
              {borrar ? 'Toca otra vez para borrarlo' : `Borrar ${fmtMes(periodo)} de este navegador`}
            </button>
          </>
        )}
      </div>

      {editando && (
        <HojaCategoria comercio={editando} actual={categoriaDe(editando, manuales)}
          onElegir={c => clasificar(editando, c)} onCerrar={() => setEditando(null)} />
      )}
    </div>
  )
}
