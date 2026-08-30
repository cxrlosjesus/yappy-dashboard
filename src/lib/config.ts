// Ajustes del panel. Lo que antes estaba clavado en el código y solo servía
// para una persona: en qué días cae la quincena y cuánto entra en cada una.
//
// Vive en localStorage como todo lo demás del checklist, así que es por
// navegador. `leerConfig()` siempre devuelve algo usable: si no hay nada
// guardado, o lo guardado está corrupto, cae a los valores por defecto.

export interface Config {
  dias_quincena: [number, number]   // días del mes en que te pagan
  ingresos: [number, number]        // cuánto entra en cada una, en ese mismo orden
}

// El ingreso arranca en 0 a propósito: no hay un valor por defecto honesto
// para alguien que abre la app por primera vez. Se pone en Ajustes.
export const CONFIG_DEFAULT: Config = {
  dias_quincena: [12, 26],
  ingresos: [0, 0],
}

export const STORAGE_CONFIG = 'config_app'

// Los días se normalizan siempre: enteros, dentro de 1–31 y en orden.
// Un mes corto se recorta al último día (el 31 cae el 28 en febrero), eso lo
// resuelve `cobroEnMes` en quincenas.ts.
export function normalizarDias(a: number, b: number): [number, number] {
  const limpiar = (n: number) => Math.min(Math.max(Math.round(n) || 1, 1), 31)
  const x = limpiar(a)
  const y = limpiar(b)
  return x <= y ? [x, y] : [y, x]
}

function numeroValido(n: unknown): n is number {
  return typeof n === 'number' && isFinite(n) && n >= 0
}

export function leerConfig(): Config {
  if (typeof window === 'undefined') return CONFIG_DEFAULT
  try {
    const crudo = localStorage.getItem(STORAGE_CONFIG)
    if (!crudo) return CONFIG_DEFAULT
    const c = JSON.parse(crudo) as Record<string, unknown>

    const dias = Array.isArray(c.dias_quincena) && c.dias_quincena.length === 2
      ? normalizarDias(Number(c.dias_quincena[0]), Number(c.dias_quincena[1]))
      : CONFIG_DEFAULT.dias_quincena

    // Migración: antes era un solo `ingreso_quincenal` para las dos quincenas.
    // Se reparte igual en ambas y a partir de ahí cada una se edita aparte.
    let ingresos: [number, number] = CONFIG_DEFAULT.ingresos
    if (Array.isArray(c.ingresos) && c.ingresos.length === 2) {
      const a = Number(c.ingresos[0])
      const b = Number(c.ingresos[1])
      ingresos = [numeroValido(a) ? a : 0, numeroValido(b) ? b : 0]
    } else if (numeroValido(c.ingreso_quincenal)) {
      ingresos = [c.ingreso_quincenal, c.ingreso_quincenal]
    }

    return { dias_quincena: dias, ingresos }
  } catch {
    return CONFIG_DEFAULT
  }
}

export function guardarConfig(c: Config): void {
  try {
    localStorage.setItem(STORAGE_CONFIG, JSON.stringify(c))
    // Para que las otras vistas abiertas se enteren sin recargar, igual que
    // hace `deudas_lista`.
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_CONFIG }))
  } catch {}
}

// Cuál de los dos ingresos toca en una quincena concreta. Se compara contra el
// primer día YA RECORTADO al mes, porque en febrero una quincena el 30 cae el
// 28 y si no, no coincidiría con ninguno.
export function ingresoDeQuincena(config: Config, quincena: Date): number {
  const ultimoDia = new Date(quincena.getFullYear(), quincena.getMonth() + 1, 0).getDate()
  const primero = Math.min(config.dias_quincena[0], ultimoDia)
  return quincena.getDate() === primero ? config.ingresos[0] : config.ingresos[1]
}

export function ingresoMensual(config: Config): number {
  return config.ingresos[0] + config.ingresos[1]
}
