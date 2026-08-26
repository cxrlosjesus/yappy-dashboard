import { notion } from './notion'
import type { PageObjectResponse } from '@notionhq/client/build/src/api-endpoints'
import type { Compra, CompraItem } from '@/types/compras'

const DB_ID = process.env.NOTION_COMPRAS_DB_ID!

function chunkText(text: string, size = 1900): { text: { content: string } }[] {
  const chunks: { text: { content: string } }[] = []
  for (let i = 0; i < text.length; i += size) {
    chunks.push({ text: { content: text.slice(i, i + size) } })
  }
  return chunks.length ? chunks : [{ text: { content: '' } }]
}

function pageToCompra(page: PageObjectResponse): Compra {
  const props = page.properties as any
  let items: CompraItem[] = []
  try {
    const raw = (props['Items JSON']?.rich_text ?? []).map((rt: any) => rt.plain_text).join('')
    items = JSON.parse(raw || '[]')
  } catch {}
  return {
    id: page.id,
    nombre: props['Nombre']?.title?.[0]?.plain_text ?? '',
    fecha: props['Fecha']?.date?.start ?? '',
    total: props['Total']?.number ?? 0,
    metodo_pago: props['Metodo Pago']?.select?.name ?? 'Desconocido',
    email_id: props['Email ID']?.rich_text?.[0]?.plain_text ?? '',
    cufe: props['CUFE']?.rich_text?.[0]?.plain_text ?? '',
    items,
    items_count: props['Items Count']?.number ?? items.length,
  }
}

export async function getCompras(): Promise<Compra[]> {
  const res = await notion.databases.query({
    database_id: DB_ID,
    sorts: [{ property: 'Fecha', direction: 'descending' }],
    page_size: 100,
  })
  return res.results
    .filter((p): p is PageObjectResponse => p.object === 'page')
    .map(pageToCompra)
}

export async function getCompraByEmailId(emailId: string): Promise<Compra | null> {
  const res = await notion.databases.query({
    database_id: DB_ID,
    filter: { property: 'Email ID', rich_text: { equals: emailId } },
    page_size: 1,
  })
  const pages = res.results.filter((p): p is PageObjectResponse => p.object === 'page')
  return pages.length > 0 ? pageToCompra(pages[0]) : null
}

export async function crearCompra(data: Omit<Compra, 'id'>): Promise<void> {
  await notion.pages.create({
    parent: { database_id: DB_ID },
    properties: {
      'Nombre':      { title: [{ text: { content: data.nombre } }] },
      'Fecha':       { date: { start: data.fecha } },
      'Total':       { number: data.total },
      'Metodo Pago': { select: { name: data.metodo_pago } },
      'Email ID':    { rich_text: [{ text: { content: data.email_id } }] },
      'CUFE':        { rich_text: [{ text: { content: data.cufe } }] },
      'Items JSON':  { rich_text: chunkText(JSON.stringify(data.items)) },
      'Items Count': { number: data.items_count },
    },
  })
}

export async function actualizarCompra(id: string, data: Omit<Compra, 'id'>): Promise<void> {
  await notion.pages.update({
    page_id: id,
    properties: {
      'Total':       { number: data.total },
      'Metodo Pago': { select: { name: data.metodo_pago } },
      'Items JSON':  { rich_text: chunkText(JSON.stringify(data.items)) },
      'Items Count': { number: data.items_count },
    },
  })
}
