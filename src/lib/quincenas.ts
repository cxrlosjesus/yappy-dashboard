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

export function getNextDueDate(dia_cobro: number, hoy: Date = new Date()): Date {
  const thisMonth = new Date(hoy.getFullYear(), hoy.getMonth(), dia_cobro)
  if (thisMonth > hoy) return thisMonth
  return new Date(hoy.getFullYear(), hoy.getMonth() + 1, dia_cobro)
}

// Aparta la mitad del monto en cada una de las dos quincenas anteriores al
// cobro. Devuelve null si la quincena consultada no es ninguna de esas dos.
export function getAllocacion(
  dia_cobro: number,
  monto: number,
  quincenaDate: Date,
  hoy: Date = new Date(),
): { amount: number; dueDate: Date } | null {
  const nextDue = getNextDueDate(dia_cobro, hoy)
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
