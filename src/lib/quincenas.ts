// Lógica de quincenas: caen el 12 y el 26 de cada mes.
// Extraída de PagosFijosClient para poder probarla sin React.
// El parámetro `hoy` existe para poder fijar la fecha en las pruebas; en
// producción se omite y usa el reloj real.

export function getNextQuincena(from: Date): Date {
  const day = from.getDate()
  const m = from.getMonth()
  const y = from.getFullYear()
  if (day <= 12) return new Date(y, m, 12)
  if (day <= 26) return new Date(y, m, 26)
  return new Date(y, m + 1, 12)
}

function diasDelMes(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate()
}

// Día de cobro dentro de un mes concreto, recortado al último día si el mes es
// más corto: un cobro el 31 cae el 28 en febrero, no el 3 de marzo.
function cobroEnMes(y: number, m: number, dia_cobro: number): Date {
  return new Date(y, m, Math.min(dia_cobro, diasDelMes(y, m)))
}

// Avanza n quincenas desde una fecha. n = 1 es la próxima quincena.
// Las quincenas caen el 12 y el 26, así que avanzar es alternar entre ambas.
export function avanzarQuincenas(desde: Date, n: number): Date {
  let q = getNextQuincena(desde)
  for (let i = 1; i < n; i++) {
    q = q.getDate() === 12
      ? new Date(q.getFullYear(), q.getMonth(), 26)
      : new Date(q.getFullYear(), q.getMonth() + 1, 12)
  }
  return q
}

export function getNextDueDate(dia_cobro: number, desde: Date = new Date()): Date {
  const thisMonth = cobroEnMes(desde.getFullYear(), desde.getMonth(), dia_cobro)
  if (thisMonth > desde) return thisMonth
  return cobroEnMes(desde.getFullYear(), desde.getMonth() + 1, dia_cobro)
}

// Aparta la mitad del monto en cada una de las dos quincenas anteriores al
// cobro. Devuelve null si la quincena consultada no es ninguna de esas dos.
//
// El cobro se busca a partir de `quincenaDate`, NO de la fecha de hoy: lo que
// una quincena debe apartar depende solo de la quincena, no del día en que
// abras la app. Calcularlo desde hoy hacía que al mirar la quincena siguiente
// se omitieran los cobros que aún no habían pasado.
export function getAllocacion(
  dia_cobro: number,
  monto: number,
  quincenaDate: Date,
): { amount: number; dueDate: Date } | null {
  const nextDue = getNextDueDate(dia_cobro, quincenaDate)
  const nextDueTime = nextDue.getTime()
  const y = nextDue.getFullYear()
  const m = nextDue.getMonth()
  const candidatas = [
    new Date(y, m - 2, 26),
    new Date(y, m - 1, 12),
    new Date(y, m - 1, 26),
    new Date(y, m, 12),
    new Date(y, m, 26),
  ].filter(q => q.getTime() < nextDueTime)
  const Q2 = candidatas[candidatas.length - 1]
  const Q1 = candidatas[candidatas.length - 2]
  if (!Q1 || !Q2) return null
  const qTime = quincenaDate.getTime()
  if (qTime === Q1.getTime() || qTime === Q2.getTime()) {
    return { amount: monto / 2, dueDate: nextDue }
  }
  return null
}
