import DeudasClient from '@/app/_components/DeudasClient'

// Las deudas viven en localStorage (igual que la lista de pagos fijos),
// así que no hay fetch que hacer en el servidor.
export default function DeudasPage() {
  return <DeudasClient />
}
