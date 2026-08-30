import type { PagoFijoCategoria } from '@/types/pagos-fijos'

// Sistema de color de la app.
//
// Estos valores no son de gusto, están medidos:
//  · la paleta categórica pasa el validador de dataviz — ΔE visión normal 19.6
//    (piso 15) y ΔE daltonismo 9.1 (objetivo 8) en pares adyacentes
//  · cada combinación texto/fondo de abajo pasa WCAG 2.2 AA (4.5:1 texto,
//    3:1 componentes de interfaz), con el ratio real anotado al lado
//
// Dos reglas ordenan todo:
//
//  1. **Verde y rojo son colores de estado** (pagado, positivo, alerta) y por
//     eso quedan FUERA de la paleta de categorías. Antes Ahorro era verde y
//     Deudas roja, y chocaban con el verde de "pagado".
//  2. **No hay bloque oscuro.** Los headers son del mismo tono que la página;
//     el peso lo dan el tamaño y la tinta, no un fondo saturado. El único
//     oscuro que queda es `acento`, para botones primarios y el toast.

export const C = {
  // Superficies
  canvas:   '#F4F6F9',   // fondo de página — y ahora también el del header
  hoja:     '#FFFFFF',   // la hoja del checklist
  linea:    '#E6E9EF',   // separador entre secciones
  relleno:  '#F1F3F7',   // círculo del icono sin marcar
  pista:    '#CFD5E0',   // pista de las barras de progreso (3.15:1 con `ok`)

  // Tinta
  ink1:     '#14161A',   // 18.11:1 sobre hoja · 16.73:1 sobre canvas
  ink2:     '#4A5160',   //  7.96:1 sobre hoja ·  7.36:1 sobre canvas
  ink3:     '#6E7684',   //  4.58:1 sobre hoja — notas dentro de la hoja
  inkHead:  '#69717E',   //  4.55:1 sobre canvas — etiquetas del header
  chevron:  '#8A92A1',   //  3.13:1 sobre hoja (componente)

  // Acento: el único bloque oscuro que queda (botones primarios, toast)
  acento:   '#1F232B',   // 15.75:1 con texto blanco encima

  // Estado — reservados, nunca se usan como color de categoría
  ok:       '#0E855B',   //  4.64:1 con el ✓ blanco encima
  okText:   '#0F7B54',   //  5.27:1 sobre hoja · 4.87:1 sobre canvas
  malText:  '#C0362F',   //  5.51:1 sobre hoja · 5.09:1 sobre canvas
  warn:     '#B26B00',   //  3.78:1 contra la pista (componente)
  warnText: '#8A5A00',   //  5.93:1

  onDark:   '#FFFFFF',   // texto sobre `acento`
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
