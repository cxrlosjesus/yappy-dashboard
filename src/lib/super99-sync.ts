import { crearCompra, actualizarCompra, getCompraByEmailId } from './compras-queries'
import type { CompraItem, CategoriaItem } from '@/types/compras'

async function getAccessToken(): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id:     process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type:    'refresh_token',
    }),
  })
  const data = await res.json()
  if (!data.access_token) throw new Error(`OAuth error: ${JSON.stringify(data)}`)
  return data.access_token
}

function decodeBase64(data: string): string {
  return Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8')
}

function extractBody(payload: any): string {
  if (payload.body?.data) return decodeBase64(payload.body.data)
  if (payload.parts) {
    for (const part of payload.parts) {
      const text = extractBody(part)
      if (text) return text
    }
  }
  return ''
}

function extractDgiUrl(html: string): string | null {
  const match = html.match(/https:\/\/dgi-fep\.mef\.gob\.pa\/Consultas\/FacturasPorQR[^"'\s<>]+/)
  return match ? match[0].replace(/&amp;/g, '&') : null
}

function extractCufe(url: string): string {
  const m = url.match(/[?&]chFE=([^&]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

function categorizar(desc: string): CategoriaItem {
  const d = desc.toLowerCase()

  const alcohol = ['cerveza','balboa','atlas','corona','heineken','ron','vino','whisky',
    'vodka','licor','flor de caña','cachaça','cacha','seco','gin','beer','lager']
  if (alcohol.some(k => d.includes(k))) return 'alcohol'

  const medicamentos = ['zyrtec','acetamino','paracetamol','ibuprofeno','loratadina',
    'rupatadine','celoxol','nor-cetin','norcet','cetirizina','claritin','omeprazol',
    'mg ','tableta','capsula','jarabe','antibio','farmacia','medic','amoxicilina']
  if (medicamentos.some(k => d.includes(k))) return 'medicamentos'

  const higiene = ['colgate','crest','oral','shampoo','champu','jabón','jabon','desodorante',
    'satin','dove','axe','secret','papel higiénico','papel higienico','toalla','detergente',
    'suavizante','cloro','pinesol','lysol','ajax','crema','locion','maquillaje','kotex',
    'always','tampax','pañal','panal','clorets','colcafe','brut','aromatizante','little trees']
  if (higiene.some(k => d.includes(k))) return 'higiene'

  const mascotas = ['perro','gato','rufo','pedigree','whiskas','cat','dog','mascota',
    'alimento animal','pet','kibble']
  if (mascotas.some(k => d.includes(k))) return 'mascotas'

  const bebidas = ['agua','dasani','cristal','coca-cola','pepsi','sprite','fanta','fresca',
    'soda','ginger ale','schweppes','jugo','néctar','nectar','limonada','té','te helado',
    'nescafe','café durán','cafe duran','colcafe','nescafé','leche','chiricana','la villa',
    'evaporada','condensada','bebida','refresco','fuze','pony malta','malta','milo']
  if (bebidas.some(k => d.includes(k))) return 'bebidas'

  return 'comida'
}

function detectarMetodoPago(html: string): string {
  const lower = html.toLowerCase()
  if (lower.includes('tarjeta de crédito') || lower.includes('credito') || lower.includes('crédito')) return 'Tarjeta crédito'
  if (lower.includes('tarjeta de débito') || lower.includes('debito') || lower.includes('débito')) return 'Tarjeta débito'
  if (lower.includes('efectivo')) return 'Efectivo'
  return 'Desconocido'
}

function parseDgiHtml(html: string): { items: CompraItem[]; metodo: string; total: number } {
  const metodo = detectarMetodoPago(html)

  // DGI table has 13 columns:
  // 0: Linea, 1: Código, 2: Descripción, 3: Info interés, 4: Cantidad,
  // 5: Precio Unitario, 6: Descuento, 7: Monto, 8: ITBMS, 9: ISC, 10: Acarreo, 11: Seguro, 12: Total
  const items: CompraItem[] = []

  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let rowMatch: RegExpExecArray | null

  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const cells = [...rowMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)]
      .map(m => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())

    if (cells.length < 13) continue

    const lineNum = parseInt(cells[0])
    if (isNaN(lineNum) || lineNum <= 0) continue

    const desc = cells[2]
    const qty = parseFloat(cells[4])
    const unitPrice = parseFloat(cells[5])
    const total = parseFloat(cells[12])

    if (!desc || isNaN(qty) || isNaN(unitPrice) || isNaN(total)) continue
    if (unitPrice <= 0) continue

    items.push({
      descripcion: desc,
      cantidad: qty,
      precio_unit: unitPrice,
      total,
      categoria: categorizar(desc),
    })
  }

  // "Valor Total: 16.48"
  const totalMatch = html.match(/Valor Total[^0-9]*([\d]+\.[\d]{2})/i)
  const total = totalMatch ? parseFloat(totalMatch[1]) : items.reduce((s, it) => s + it.total, 0)

  return { items, metodo, total }
}

export async function syncSuper99(): Promise<{ nuevas: number; revisadas: number; errores: number }> {
  const accessToken = await getAccessToken()

  // Search for Super 99 / Ricamar invoice emails
  const query = encodeURIComponent('from:noreply@ricamar.com.pa OR from:facturas@ricamar.com.pa OR (RICAMAR factura electrónica) OR (Super 99 factura) subject:factura')
  const searchRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=50`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  const { messages = [] } = await searchRes.json()

  // Also search by the known sender pattern from our previous work
  const query2 = encodeURIComponent('IMPORTADORA RICAMAR factura electronica')
  const searchRes2 = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query2}&maxResults=50`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  const { messages: messages2 = [] } = await searchRes2.json()

  // Deduplicate
  const seen = new Set<string>()
  const allMessages: { id: string }[] = []
  for (const m of [...messages, ...messages2]) {
    if (!seen.has(m.id)) {
      seen.add(m.id)
      allMessages.push(m)
    }
  }

  let nuevas = 0
  let errores = 0

  for (const msg of allMessages) {
    try {
      const existing = await getCompraByEmailId(msg.id)
      // Skip only if already stored with real data
      if (existing && existing.items_count > 0) continue

      // Get full email
      const fullRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      )
      const fullData = await fullRes.json()
      const body = extractBody(fullData.payload)

      const dgiUrl = extractDgiUrl(body)
      if (!dgiUrl) continue

      // Fetch DGI invoice page
      const dgiRes = await fetch(dgiUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0' },
        signal: AbortSignal.timeout(15000),
      })
      if (!dgiRes.ok) continue
      const dgiHtml = await dgiRes.text()

      const { items, metodo, total } = parseDgiHtml(dgiHtml)

      // Get email date
      const dateHeader = fullData.payload?.headers?.find((h: any) => h.name === 'Date')?.value ?? ''
      const fecha = new Date(dateHeader).toISOString().slice(0, 10)
      const [year, month, day] = fecha.split('-')
      const nombre = `Super 99 — ${day}/${month}/${year}`
      const cufe = extractCufe(dgiUrl)

      const payload = {
        nombre, fecha, total,
        metodo_pago: metodo,
        email_id: msg.id,
        cufe, items,
        items_count: items.length,
      }

      if (existing) {
        await actualizarCompra(existing.id, payload)
      } else {
        await crearCompra(payload)
      }
      nuevas++
    } catch {
      errores++
    }
  }

  return { nuevas, revisadas: allMessages.length, errores }
}
