// Ajustes del panel. Lo que antes estaba clavado en el código y solo servía
// para una persona: en qué días cae la quincena y cuánto entra en cada una.
//
// Vive en localStorage como todo lo demás del checklist, así que es por
// navegador. `leerConfig()` siempre devuelve algo usable: si no hay nada
// guardado, o lo guardado está corrupto, cae a los valores por defecto.

export interface Config {
  dias_quincena: [number, number]   // días del mes en que te pagan
  ingreso_quincenal: number         // cuánto entra en cada quincena
}

// El ingreso arranca en 0 a propósito: no hay un valor por defecto honesto
// para alguien que abre la app por primera vez. Se pone en Ajustes.
export const CONFIG_DEFAULT: Config = {
  dias_quincena: [12, 26],
  ingreso_quincenal: 0,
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

export function leerConfig(): Config {
  if (typeof window === 'undefined') return CONFIG_DEFAULT
  try {
    const crudo = localStorage.getItem(STORAGE_CONFIG)
    if (!crudo) return CONFIG_DEFAULT
    const c = JSON.parse(crudo) as Partial<Config>
    const dias = Array.isArray(c.dias_quincena) && c.dias_quincena.length === 2
      ? normalizarDias(c.dias_quincena[0], c.dias_quincena[1])
      : CONFIG_DEFAULT.dias_quincena
    const ingreso = typeof c.ingreso_quincenal === 'number' && c.ingreso_quincenal >= 0
      ? c.ingreso_quincenal
      : CONFIG_DEFAULT.ingreso_quincenal
    return { dias_quincena: dias, ingreso_quincenal: ingreso }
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
