import PagosFijosClient from '@/app/_components/PagosFijosClient'
import { PAGOS_FIJOS } from '@/lib/pagos-fijos-data'

// Sin contraseña, esta página no puede leer nada del servidor: antes cruzaba
// las facturas de Notion para pisar el monto de Tigo con el real, y esa era
// la factura de una persona concreta. Ahora el checklist es 100% local, así
// que la ruta deja de ser dinámica.
export default function RecurrentesPage() {
  return <PagosFijosClient pagos={PAGOS_FIJOS} facturas={[]} />
}
