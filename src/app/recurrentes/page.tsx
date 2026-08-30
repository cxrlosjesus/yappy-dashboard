import PagosFijosClient from '@/app/_components/PagosFijosClient'
import { PAGOS_FIJOS } from '@/lib/pagos-fijos-data'
import { getFacturas } from '@/lib/facturas-queries'

export const dynamic = 'force-dynamic'

export default async function RecurrentesPage() {
  // Las facturas solo sirven para pisar el monto hardcodeado de un pago fijo
  // con el real. Si Notion no responde, el checklist vale igual: se muestra
  // con los montos de la semilla en vez de tumbar la pantalla entera.
  let facturas: Awaited<ReturnType<typeof getFacturas>> = []
  try {
    facturas = await getFacturas()
  } catch (e) {
    console.error('No se pudieron leer las facturas de Notion:', e)
  }

  return <PagosFijosClient pagos={PAGOS_FIJOS} facturas={facturas} />
}
