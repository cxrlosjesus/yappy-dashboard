// Módulo Gastos: análisis del estado de cuenta del banco (Excel de Banco
// General). Todo vive en localStorage; el archivo nunca sale del navegador.

export type CategoriaGasto =
  | 'comida' | 'cafe' | 'super' | 'gasolina' | 'salidas' | 'compras'
  | 'farmacia' | 'suscripciones' | 'juegos' | 'trabajo' | 'efectivo'
  | 'comisiones' | 'transferencias' | 'otros'

// Un traspaso es plata que se mueve entre cuentas propias: ni gasto ni ingreso.
export type TipoMovimiento = 'gasto' | 'traspaso' | 'ingreso'

export interface MovimientoBanco {
  fecha: string      // YYYY-MM-DD, la fecha en que el banco lo registró
  comercio: string   // nombre limpio, sin número de tarjeta ni de cuenta
  monto: number      // con signo: negativo = salió de la cuenta
  saldo: number
  tipo: TipoMovimiento
}

export interface EstadoCuenta {
  periodo: string    // YYYY-MM, el mes que dice el título del archivo
  cuadra: boolean    // cada saldo coincide con el anterior + el monto
  movimientos: MovimientoBanco[]
}

// Correcciones del usuario: comercio → categoría.
export type CategoriasManuales = Record<string, CategoriaGasto>
