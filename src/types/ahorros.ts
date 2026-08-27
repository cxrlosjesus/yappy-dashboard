export interface AporteAhorro {
  fecha: string   // YYYY-MM-DD
  monto: number   // negativo = retiro
}

export interface CuentaAhorro {
  id: string
  banco: string              // "Banco General", "Banistmo"…
  alias?: string             // "Fondo de emergencia", "Viaje"
  emoji: string
  saldo: number              // cuánto hay hoy en la cuenta
  meta?: number              // objetivo, opcional
  aporte_quincenal: number   // cuánto le metes cada quincena
  creada: string             // YYYY-MM-DD
  aportes: AporteAhorro[]
}
