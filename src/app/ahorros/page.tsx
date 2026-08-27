import AhorrosClient from '@/app/_components/AhorrosClient'

// Las cuentas viven en localStorage (igual que pagos fijos y deudas),
// así que no hay fetch que hacer en el servidor.
export default function AhorrosPage() {
  return <AhorrosClient />
}
