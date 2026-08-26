import { getCompras } from '@/lib/compras-queries'
import ComprasClient from '@/app/_components/ComprasClient'

export const dynamic = 'force-dynamic'

export default async function ComprasPage() {
  const compras = await getCompras()
  return <ComprasClient compras={compras} />
}
