// 'deuda' no se crea desde el editor de pagos fijos: se sintetiza a partir de
// la lista de deudas (localStorage `deudas_lista`) para que aparezca en el
// checklist quincenal.
export type PagoFijoCategoria = 'transferencia' | 'ahorro' | 'suscripcion' | 'cargo_bancario' | 'variable' | 'deuda'

export interface PagoFijo {
  id: string
  nombre: string
  monto: number
  emoji: string
  categoria: PagoFijoCategoria
  dia_cobro?: number           // para suscripciones: día del mes que cobra
  notas?: string
  quincenas_restantes?: number // gasto temporal: cuántas quincenas faltan
  quincena_inicio?: string     // ID de quincena en que fue agregado (para decrementar)
  meta?: number                // meta de ahorro (solo categoría ahorro)
  acumulado?: number           // cuánto llevan ahorrado actualmente
}
