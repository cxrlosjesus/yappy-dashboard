export type DeudaTipo = 'tarjeta' | 'prestamo' | 'personal' | 'otro'

export interface AbonoDeuda {
  fecha: string   // YYYY-MM-DD
  monto: number   // cuánto bajó el saldo; negativo = el saldo subió (solo en ajustes)
  tipo?: 'abono' | 'ajuste'   // ausente = 'abono' (registros viejos)
}

export interface Deuda {
  id: string
  nombre: string
  emoji: string
  tipo: DeudaTipo
  saldo: number              // cuánto se debe hoy
  pago_mensual: number       // SIEMPRE el total del mes, aunque se pague quincenal
  frecuencia?: 'mensual' | 'quincenal'   // ausente = 'mensual' (registros viejos)
  tasa_anual: number         // % de interés anual (0 si no aplica)
  monto_original?: number    // para calcular el % ya pagado
  dia_pago?: number          // día del mes en que se paga
  acreedor?: string          // banco / persona
  notas?: string
  creada: string             // YYYY-MM-DD
  abonos: AbonoDeuda[]
}
