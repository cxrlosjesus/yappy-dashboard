import type { PagoFijoCategoria } from '@/types/pagos-fijos'

// Sistema de color del panel de pagos fijos.
//
// Estos valores no son de gusto, están medidos:
//  · la paleta categórica pasa el validador de dataviz — ΔE visión normal 19.6
//    (piso 15) y ΔE daltonismo 9.1 (objetivo 8) en pares adyacentes
//  · cada combinación texto/fondo de abajo pasa WCAG 2.2 AA (4.5:1 texto,
//    3:1 componentes de interfaz), con el ratio real anotado al lado
//
// Regla que ordena todo: **verde y rojo son colores de estado** (pagado,
// positivo, alerta) y por eso quedan FUERA de la paleta de categorías. Antes
// Ahorro era verde y Deudas roja, y chocaban con el verde de "pagado".

export const C = {
  // Superficies
  canvas:   '#F4F6F9',   // fondo de página
  hoja:     '#FFFFFF',   // la hoja del checklist
  linea:    '#E6E9EF',   // separador entre secciones
  relleno:  '#F1F3F7',   // círculo del emoji sin marcar

  // Tinta
  ink1:     '#14161A',   // 18.11:1 — nombres y montos
  ink2:     '#4A5160',   //  7.96:1 — etiquetas de sección
  ink3:     '#6E7684',   //  4.58:1 — notas, contadores, ítem ya pagado
  chevron:  '#8A92A1',   //  3.13:1 — flecha de plegado (componente)

  // Estado — reservados, nunca se usan como color de categoría
  ok:       '#0E855B',   //  4.64:1 con el ✓ blanco encima
  okText:   '#0F7B54',   //  5.27:1
  malText:  '#C0362F',   //  5.51:1
  warn:     '#B26B00',   //  3.78:1 contra la pista de la barra (componente)
  warnText: '#8A5A00',   //  5.93:1

  // Header oscuro
  headerA:  '#12203F',   // parada clara del degradado
  headerB:  '#0A1024',   // parada oscura
  onDark:      '#FFFFFF', // 16.10:1
  onDarkSub:   '#9AA3BC', //  6.39:1
  onDarkLabel: '#848EAB', //  4.94:1
  onDarkOk:    '#5BE3A8', //  9.97:1
  onDarkBad:   '#FF8B85', //  7.12:1
} as const

// Paleta categórica, en el mismo orden en que se muestran las secciones: el
// orden ES el mecanismo de seguridad para daltonismo, no es decorativo.
// Los tres colores que no llegan a 3:1 sobre la hoja (ahorro, variable,
// suscripcion) siempre llevan su etiqueta de texto al lado — es la condición
// que exige la regla de relieve.
export const CATEGORIA_COLOR: Record<PagoFijoCategoria, string> = {
  transferencia:  '#2a78d6',  // azul
  deuda:          '#eb6834',  // naranja
  ahorro:         '#1baf7a',  // aqua
  variable:       '#eda100',  // amarillo
  suscripcion:    '#e87ba4',  // magenta
  cargo_bancario: '#4a3aa7',  // violeta
}

// Los montos van con cifras tabulares para que las columnas de dinero
// alineen y se puedan comparar de un vistazo.
export const CIFRAS = { fontVariantNumeric: 'tabular-nums' } as const
