import type { CuentaAhorro } from '@/types/ahorros'

// Semilla de cuentas de ahorro. Son las mismas que ya estaban embebidas en
// PAGOS_FIJOS con su meta y su acumulado; aquí pasan a ser la fuente de verdad.
// Los ids coinciden con los del checklist a propósito: así el ítem de ahorro
// enlaza su barra de progreso con el saldo real de la cuenta.
export const CUENTAS_EJEMPLO: CuentaAhorro[] = [
  {
    id: 'ahorro-bg',
    banco: 'Banco General',
    alias: 'Ahorro',
    emoji: 'banco',
    saldo: 565,
    meta: 1440,
    aporte_quincenal: 65,
    creada: '2026-01-01',
    aportes: [],
  },
  {
    id: 'ahorro-banistmo',
    banco: 'Banistmo',
    alias: 'Ahorro',
    emoji: 'banco',
    saldo: 385,
    meta: 1000,
    aporte_quincenal: 50,
    creada: '2026-01-01',
    aportes: [],
  },
]


// La app arranca sin cuentas: la lista de arriba era la del primer usuario y
// solo se usa para migrar (ver `AhorrosClient`). Un navegador nuevo no hereda
// las cuentas de nadie.
export const CUENTAS_AHORRO: CuentaAhorro[] = []
