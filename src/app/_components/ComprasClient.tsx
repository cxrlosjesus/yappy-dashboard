'use client'

import Link from 'next/link'
import { useState, useMemo } from 'react'
import type { Compra, CategoriaItem } from '@/types/compras'

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

function fmt(n: number) {
  return '$' + n.toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatFecha(s: string) {
  if (!s) return '—'
  const d = new Date(s + 'T12:00:00')
  return d.toLocaleDateString('es-PA', { day: '2-digit', month: 'short', year: 'numeric' })
}

function extractInvoiceNum(cufe: string): string {
  // CUFE contains date YYYYMMDD followed by the 10-digit invoice number
  const m = cufe.match(/20\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(\d{10})/)
  if (!m) return ''
  return '#' + parseInt(m[1]).toString()
}

function mesLabel(mes: string) {
  const [y, m] = mes.split('-')
  return `${MESES[parseInt(m) - 1]} ${y}`
}

// ── Category config ────────────────────────────────────────────────────────────

const CAT_CONFIG: Record<CategoriaItem, { label: string; color: string; bg: string; emoji: string }> = {
  comida:       { label: 'Comida',       color: '#1a7a4a', bg: '#e6f4ed', emoji: '🥦' },
  bebidas:      { label: 'Bebidas',      color: '#0057b3', bg: '#e0ecff', emoji: '🥤' },
  higiene:      { label: 'Higiene',      color: '#7c3d9e', bg: '#f3e8ff', emoji: '🧴' },
  medicamentos: { label: 'Medicamentos', color: '#b04000', bg: '#fff0e6', emoji: '💊' },
  alcohol:      { label: 'Alcohol',      color: '#8b5a00', bg: '#fff8e0', emoji: '🍺' },
  mascotas:     { label: 'Mascotas',     color: '#3d5a00', bg: '#edf5d0', emoji: '🐾' },
  otros:        { label: 'Otros',        color: '#555',    bg: '#f0f0f0', emoji: '🛒' },
}

const CAT_ORDER: CategoriaItem[] = ['comida','bebidas','higiene','medicamentos','alcohol','mascotas','otros']

// ── Bar chart (monthly spending) ───────────────────────────────────────────────

function BarChart({
  data,
  selectedMes,
  onSelect,
}: {
  data: { mes: string; total: number }[]
  selectedMes: string
  onSelect: (mes: string) => void
}) {
  const visible = data.slice(-12)
  const maxTotal = Math.max(...visible.map(d => d.total), 1)

  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 110, paddingTop: 8 }}>
      {visible.map(d => {
        const isSelected = d.mes === selectedMes
        const barH = Math.max(Math.round((d.total / maxTotal) * 88), 4)
        return (
          <div
            key={d.mes}
            onClick={() => onSelect(d.mes)}
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer', gap: 3 }}
          >
            {isSelected && (
              <span style={{ fontSize: 10, color: '#1a7a4a', fontWeight: 700, whiteSpace: 'nowrap' }}>
                {fmt(d.total)}
              </span>
            )}
            <div style={{
              width: '100%',
              height: barH,
              background: isSelected ? '#1a7a4a' : '#c8e6d8',
              borderRadius: '4px 4px 0 0',
              transition: 'background 0.15s',
              marginTop: 'auto',
            }} />
            <span style={{ fontSize: 9, color: isSelected ? '#1a7a4a' : '#999', fontWeight: isSelected ? 700 : 400 }}>
              {mesLabel(d.mes).slice(0, 3)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ── Category pill ──────────────────────────────────────────────────────────────

function CatBadge({ cat }: { cat: CategoriaItem }) {
  const c = CAT_CONFIG[cat]
  return (
    <span style={{
      background: c.bg, color: c.color,
      fontSize: 10, fontWeight: 600,
      borderRadius: 6, padding: '2px 6px',
      whiteSpace: 'nowrap',
    }}>
      {c.emoji} {c.label}
    </span>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function ComprasClient({ compras }: { compras: Compra[] }) {
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [selectedMes, setSelectedMes] = useState<string>('')

  // Build monthly aggregates
  const monthly = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of compras) {
      if (!c.fecha) continue
      const mes = c.fecha.slice(0, 7)
      map.set(mes, (map.get(mes) ?? 0) + c.total)
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, total]) => ({ mes, total }))
  }, [compras])

  const activeMes = selectedMes || (monthly[monthly.length - 1]?.mes ?? '')

  const comprasMes = useMemo(
    () => compras.filter(c => c.fecha?.startsWith(activeMes)),
    [compras, activeMes]
  )

  const totalMes = comprasMes.reduce((s, c) => s + c.total, 0)
  const totalGeneral = compras.reduce((s, c) => s + c.total, 0)

  // Category breakdown for selected month
  const catBreakdown = useMemo(() => {
    const map = new Map<CategoriaItem, number>()
    for (const c of comprasMes) {
      for (const it of c.items) {
        map.set(it.categoria, (map.get(it.categoria) ?? 0) + it.total)
      }
    }
    return CAT_ORDER
      .map(cat => ({ cat, total: map.get(cat) ?? 0 }))
      .filter(e => e.total > 0)
      .sort((a, b) => b.total - a.total)
  }, [comprasMes])

  // Top products overall
  const topProducts = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>()
    for (const c of compras) {
      for (const it of c.items) {
        const key = it.descripcion.toLowerCase().slice(0, 40)
        const entry = map.get(key) ?? { count: 0, total: 0 }
        map.set(key, { count: entry.count + it.cantidad, total: entry.total + it.total })
      }
    }
    return Array.from(map.entries())
      .sort(([, a], [, b]) => b.count - a.count)
      .slice(0, 8)
      .map(([key, v]) => ({ desc: key, ...v }))
  }, [compras])

  async function handleSync() {
    setSyncing(true)
    setSyncMsg('')
    try {
      const res = await fetch('/api/sync-supermercado', { method: 'POST' })
      const data = await res.json()
      if (data.ok) {
        setSyncMsg(`✓ ${data.nuevas} nuevas compras (${data.revisadas} revisadas)`)
        if (data.nuevas > 0) setTimeout(() => window.location.reload(), 1500)
      } else {
        setSyncMsg(`Error: ${data.error}`)
      }
    } catch {
      setSyncMsg('Error de conexión')
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: '16px 12px 80px', background: '#f5f5f5', minHeight: '100vh' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <Link href="/" style={{ textDecoration: 'none', color: '#555', fontSize: 20 }}>←</Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#1a1a1a' }}>🛒 Super 99</h1>
          <p style={{ margin: 0, fontSize: 12, color: '#888' }}>{compras.length} compras · {fmt(totalGeneral)} total</p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          style={{
            background: syncing ? '#ccc' : '#1a7a4a',
            color: '#fff', border: 'none',
            borderRadius: 10, padding: '8px 14px',
            fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}
        >
          {syncing ? '…' : 'Sync'}
        </button>
      </div>

      {syncMsg && (
        <div style={{ background: '#e6f4ed', color: '#1a7a4a', borderRadius: 10, padding: '8px 14px', fontSize: 13, marginBottom: 12 }}>
          {syncMsg}
        </div>
      )}

      {compras.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#888' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🛒</div>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Sin compras aún</p>
          <p style={{ margin: '4px 0 0', fontSize: 13 }}>Presiona Sync para importar desde Gmail</p>
        </div>
      ) : (
        <>
          {/* Monthly chart */}
          <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#444' }}>Gasto mensual</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: '#1a7a4a' }}>{fmt(totalMes)}</span>
            </div>
            <span style={{ fontSize: 11, color: '#888' }}>{mesLabel(activeMes)}</span>
            <BarChart data={monthly} selectedMes={activeMes} onSelect={setSelectedMes} />
          </div>

          {/* Category breakdown */}
          {catBreakdown.length > 0 && (
            <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 12 }}>
              <p style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600, color: '#444' }}>
                Categorías · {mesLabel(activeMes)}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {catBreakdown.map(({ cat, total }) => {
                  const c = CAT_CONFIG[cat]
                  const pct = totalMes > 0 ? (total / totalMes) * 100 : 0
                  return (
                    <div key={cat}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                        <span style={{ fontSize: 12, color: '#444' }}>{c.emoji} {c.label}</span>
                        <span style={{ fontSize: 12, fontWeight: 600, color: c.color }}>{fmt(total)}</span>
                      </div>
                      <div style={{ height: 5, background: '#f0f0f0', borderRadius: 3 }}>
                        <div style={{ height: 5, background: c.color, borderRadius: 3, width: `${pct}%`, opacity: 0.7 }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Visits list */}
          <div style={{ background: '#fff', borderRadius: 16, overflow: 'hidden', marginBottom: 12 }}>
            <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid #f0f0f0' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#444' }}>
                Compras · {mesLabel(activeMes)} ({comprasMes.length})
              </span>
            </div>
            {comprasMes.length === 0 ? (
              <p style={{ margin: 0, padding: '20px 16px', color: '#888', fontSize: 13 }}>Sin compras este mes</p>
            ) : (
              comprasMes.map((c, i) => {
                const isOpen = expandedId === c.id
                return (
                  <div key={c.id}>
                    {i > 0 && <div style={{ height: 1, background: '#f5f5f5', marginLeft: 16 }} />}
                    <div
                      onClick={() => setExpandedId(isOpen ? null : c.id)}
                      style={{ padding: '12px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: '#1a1a1a' }}>
                            {formatFecha(c.fecha)}
                          </span>
                          {c.cufe && (
                            <span style={{ fontSize: 10, color: '#aaa', fontWeight: 400 }}>
                              {extractInvoiceNum(c.cufe)}
                            </span>
                          )}
                        </div>
                        {c.items.length > 0 && (
                          <div style={{
                            fontSize: 10, color: '#999', marginTop: 2,
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          }}>
                            {c.items.slice(0, 4).map(it =>
                              it.descripcion.split(' ').slice(0, 3).join(' ')
                            ).join(' · ')}
                            {c.items.length > 4 ? ` +${c.items.length - 4}` : ''}
                          </div>
                        )}
                        <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
                          {c.items_count} {c.items_count === 1 ? 'artículo' : 'artículos'} · {c.metodo_pago}
                        </div>
                      </div>
                      <span style={{ fontSize: 15, fontWeight: 700, color: '#1a7a4a' }}>{fmt(c.total)}</span>
                      <span style={{ color: '#bbb', fontSize: 12 }}>{isOpen ? '▲' : '▼'}</span>
                    </div>

                    {isOpen && c.items.length > 0 && (
                      <div style={{ background: '#fafafa', borderTop: '1px solid #f0f0f0', padding: '8px 0 4px' }}>
                        {c.items.map((it, j) => (
                          <div
                            key={j}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 8,
                              padding: '6px 16px',
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 12, color: '#333' }}>{it.descripcion}</div>
                              <div style={{ fontSize: 10, color: '#aaa', marginTop: 1 }}>
                                {Number.isInteger(it.cantidad)
                                  ? `${it.cantidad} × ${fmt(it.precio_unit)}`
                                  : `${it.cantidad} kg × ${fmt(it.precio_unit)}/kg`}
                              </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                              <span style={{ fontSize: 12, fontWeight: 600, color: '#333' }}>{fmt(it.total)}</span>
                              <CatBadge cat={it.categoria} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {isOpen && c.items.length === 0 && (
                      <div style={{ background: '#fafafa', borderTop: '1px solid #f0f0f0', padding: '12px 16px' }}>
                        <p style={{ margin: 0, fontSize: 12, color: '#aaa' }}>
                          Detalle no disponible para esta compra
                        </p>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {/* Top products */}
          {topProducts.length > 0 && (
            <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 12 }}>
              <p style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600, color: '#444' }}>
                Lo más comprado (general)
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {topProducts.map((p, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      minWidth: 20, height: 20, borderRadius: 6,
                      background: '#f0f0f0', color: '#888',
                      fontSize: 10, fontWeight: 700,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>{i + 1}</span>
                    <span style={{ flex: 1, fontSize: 12, color: '#333', textTransform: 'capitalize' }}>{p.desc}</span>
                    <span style={{ fontSize: 11, color: '#888' }}>×{Math.round(p.count)}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#555' }}>{fmt(p.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 14 }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, color: '#888' }}>Promedio por visita</p>
              <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#1a7a4a' }}>
                {fmt(compras.length > 0 ? totalGeneral / compras.length : 0)}
              </p>
            </div>
            <div style={{ background: '#fff', borderRadius: 16, padding: 14 }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, color: '#888' }}>Total histórico</p>
              <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#1a7a4a' }}>{fmt(totalGeneral)}</p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
