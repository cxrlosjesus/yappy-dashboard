import type { ReactNode } from 'react'

// Set de iconos de la app. Dibujados a mano en una retícula de 24×24, solo
// trazo, sin relleno y con `currentColor`: heredan el color del contexto y
// pesan lo mismo que el texto que acompañan.
//
// Sustituyen a los emojis, que se veían de mensajería y además se pintan
// distinto en cada sistema operativo. Aquí se ven igual en todos lados.

export const ICONOS: Record<string, ReactNode> = {
  // ── Casa y vida ─────────────────────────────────────────────────────────
  casa: <><path d="M3.2 10.4 12 3.4l8.8 7" /><path d="M5.6 9.1V19a1.6 1.6 0 0 0 1.6 1.6h9.6A1.6 1.6 0 0 0 18.4 19V9.1" /></>,
  birrete: <><path d="M2.4 8.6 12 4.2l9.6 4.4-9.6 4.4z" /><path d="M6.4 10.9v4.4c0 1.5 2.5 2.7 5.6 2.7s5.6-1.2 5.6-2.7v-4.4" /><path d="M21.6 8.8v4.8" /></>,
  escudo: <path d="M12 3.2 19.2 6v5.4c0 4.3-3 7.4-7.2 8.8-4.2-1.4-7.2-4.5-7.2-8.8V6z" />,
  sofa: <><path d="M5 12.2V9.4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2.8" /><path d="M3.6 12.2h16.8a1.6 1.6 0 0 1 1.6 1.6v3.4H2V13.8a1.6 1.6 0 0 1 1.6-1.6z" /><path d="M5.2 17.2v2.2M18.8 17.2v2.2" /></>,
  salud: <><circle cx="12" cy="12" r="8.2" /><path d="M12 8.4v7.2M8.4 12h7.2" /></>,
  huella: <><circle cx="8" cy="8.8" r="1.7" /><circle cx="12" cy="7.2" r="1.7" /><circle cx="16" cy="8.8" r="1.7" /><path d="M12 12.4c-2.6 0-4.7 2-4.7 4.1 0 1.6 1.3 2.6 2.8 2.6h3.8c1.5 0 2.8-1 2.8-2.6 0-2.1-2.1-4.1-4.7-4.1z" /></>,

  // ── Transporte y viajes ─────────────────────────────────────────────────
  carro: <><path d="M3.6 17.4v-3l1.8-5a2 2 0 0 1 1.9-1.3h9.4a2 2 0 0 1 1.9 1.3l1.8 5v3" /><path d="M3.6 17.4h16.8" /><circle cx="7.6" cy="17.6" r="1.6" /><circle cx="16.4" cy="17.6" r="1.6" /></>,
  gasolina: <><path d="M4.4 20.8V5.4a2 2 0 0 1 2-2h5.2a2 2 0 0 1 2 2v15.4z" /><path d="M4.4 9.6h9.2" /><path d="M16.8 7.6 19.2 10v7.4a1.7 1.7 0 0 1-3.4 0V13h-2.2" /></>,
  avion: <path d="M12 3.4c.9 0 1.5.9 1.5 2v4.2l6.7 3.8v1.8l-6.7-2v3.8l2.1 1.5v1.4L12 18.9l-3.6.9v-1.4l2.1-1.5v-3.8l-6.7 2v-1.8l6.7-3.8V5.4c0-1.1.6-2 1.5-2z" />,
  salvavidas: <><circle cx="12" cy="12" r="8.4" /><circle cx="12" cy="12" r="3.6" /><path d="M6.1 6.1 9.5 9.5M17.9 6.1 14.5 9.5M6.1 17.9 9.5 14.5M17.9 17.9 14.5 14.5" /></>,

  // ── Compras y consumo ───────────────────────────────────────────────────
  carrito: <><path d="M2.6 3.6h2.3l2.5 11.6h10.6" /><path d="M7.4 12.4h10.4l1.7-6.4H6" /><circle cx="9.4" cy="19.4" r="1.3" /><circle cx="17.4" cy="19.4" r="1.3" /></>,
  plato: <><circle cx="12" cy="12" r="8.4" /><circle cx="12" cy="12" r="3.6" /></>,
  taza: <><path d="M4.4 9h12.2v6.4a4 4 0 0 1-4 4H8.4a4 4 0 0 1-4-4z" /><path d="M16.6 10.8h1.6a2.4 2.4 0 0 1 0 4.8h-1.6" /><path d="M8.4 3.6v2.2M12.4 3.6v2.2" /></>,
  caja: <><path d="M3.2 7.6 12 3.4l8.8 4.2v8.8L12 20.6l-8.8-4.2z" /><path d="M3.2 7.6 12 11.8l8.8-4.2M12 11.8v8.8" /></>,
  regalo: <><path d="M3.4 11.4h17.2v9.2H3.4z" /><path d="M2.6 7.4h18.8v4H2.6zM12 7.4v13.2" /><path d="M12 7.4S10.6 3.4 8.4 3.4a2 2 0 0 0 0 4M12 7.4s1.4-4 3.6-4a2 2 0 0 1 0 4" /></>,

  // ── Servicios y suscripciones ───────────────────────────────────────────
  telefono: <><rect x="7" y="2.6" width="10" height="18.8" rx="2.4" /><path d="M10.6 18.6h2.8" /></>,
  pantalla: <><rect x="2.6" y="4.4" width="18.8" height="12.6" rx="2.2" /><path d="M12 17v3.8M8.6 20.8h6.8" /></>,
  mando: <><path d="M8.4 9.2h7.2a5.6 5.6 0 0 1 5.6 5.6 3.4 3.4 0 0 1-3.4 3.4c-1.4 0-2-1-3-1H9.2c-1 0-1.6 1-3 1a3.4 3.4 0 0 1-3.4-3.4 5.6 5.6 0 0 1 5.6-5.6z" /><path d="M6.6 12.6v2.6M5.3 13.9h2.6" /><circle cx="16.4" cy="13.4" r=".9" /><circle cx="18.4" cy="15.4" r=".9" /></>,
  nube: <path d="M7.2 18.4a4.4 4.4 0 0 1-.4-8.8 5.8 5.8 0 0 1 11.1 1.3 3.8 3.8 0 0 1-.5 7.5z" />,
  pelicula: <><rect x="2.6" y="4.6" width="18.8" height="14.8" rx="2.2" /><path d="M7.6 4.6v14.8M16.4 4.6v14.8M2.6 12h18.8" /></>,
  musica: <><path d="M9.4 17.4V6.2l9.2-2v11.2" /><circle cx="7.2" cy="17.6" r="2.2" /><circle cx="16.4" cy="15.4" r="2.2" /></>,
  chip: <><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="2.2" /><path d="M9.8 2.8v3.8M14.2 2.8v3.8M9.8 17.4v3.8M14.2 17.4v3.8" /><path d="M2.8 9.8h3.8M2.8 14.2h3.8M17.4 9.8h3.8M17.4 14.2h3.8" /></>,
  libro: <><path d="M12 7.2a4 4 0 0 0-4-2.6H3.6v12.8H8a4 4 0 0 1 4 2.6" /><path d="M12 7.2a4 4 0 0 1 4-2.6h4.4v12.8H16a4 4 0 0 0-4 2.6" /><path d="M12 7.2v12.8" /></>,
  pesa: <><path d="M6.6 9.2v5.6M4.2 10.6v2.8M17.4 9.2v5.6M19.8 10.6v2.8M6.6 12h10.8" /></>,
  laptop: <><rect x="4.4" y="5" width="15.2" height="10" rx="1.6" /><path d="M2.4 18.4h19.2" /></>,

  // ── Dinero ──────────────────────────────────────────────────────────────
  banco: <><path d="M3.2 9.6 12 4.4l8.8 5.2" /><path d="M5.8 10.2V18M10 10.2V18M14 10.2V18M18.2 10.2V18" /><path d="M3.6 20.6h16.8" /></>,
  tarjeta: <><rect x="2.6" y="5.2" width="18.8" height="13.6" rx="2.4" /><path d="M2.6 9.9h18.8M6.4 14.8h3.6" /></>,
  billete: <><rect x="2.6" y="6" width="18.8" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6 10.4v3.2M18 10.4v3.2" /></>,
  ahorro: <><circle cx="12" cy="12" r="8.4" /><path d="M12 7v10" /><path d="M14.4 9.6h-3.6a1.9 1.9 0 0 0 0 3.8h2.4a1.9 1.9 0 0 1 0 3.8H9.6" /></>,
  diana: <><circle cx="12" cy="12" r="8.2" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="1.3" /></>,
  grafico: <><path d="M3.4 20.4h17.2" /><path d="M6.6 20.4v-6.2M11 20.4V7.4M15.4 20.4v-9M19.8 20.4V4.6" /></>,

  // ── Personas y papeles ──────────────────────────────────────────────────
  personas: <><circle cx="8.6" cy="8.4" r="2.9" /><circle cx="16.4" cy="9.2" r="2.4" /><path d="M2.8 19.6a5.9 5.9 0 0 1 11.6 0" /><path d="M15.4 13.6a5.1 5.1 0 0 1 5.8 4.8" /></>,
  documento: <><path d="M6.2 2.8h7.2l4.6 4.6v13.8H6.2z" /><path d="M13.4 2.8v4.6h4.6" /><path d="M9 13h6M9 16.6h6" /></>,
  herramienta: <path d="M15.6 3.4a5 5 0 0 0-4.2 7.6L3.6 18.8a1.8 1.8 0 0 0 2.6 2.6l7.8-7.8a5 5 0 0 0 6-6.6l-2.8 2.8-2.6-.6-.6-2.6z" />,
  lista: <><rect x="4.6" y="4" width="14.8" height="17" rx="2.2" /><path d="M9 3v2.4h6V3z" /><path d="M8.6 11h7M8.6 15.4h4.6" /></>,

  // ── Interfaz ────────────────────────────────────────────────────────────
  ajustes: <><circle cx="12" cy="12" r="3.2" /><path d="M19.1 14.4a1.5 1.5 0 0 0 .3 1.7l.1.1a1.8 1.8 0 1 1-2.6 2.6l-.1-.1a1.5 1.5 0 0 0-1.7-.3 1.5 1.5 0 0 0-.9 1.4v.2a1.8 1.8 0 1 1-3.6 0v-.1a1.5 1.5 0 0 0-1-1.4 1.5 1.5 0 0 0-1.7.3l-.1.1a1.8 1.8 0 1 1-2.6-2.6l.1-.1a1.5 1.5 0 0 0 .3-1.7 1.5 1.5 0 0 0-1.4-.9h-.2a1.8 1.8 0 1 1 0-3.6h.1a1.5 1.5 0 0 0 1.4-1 1.5 1.5 0 0 0-.3-1.7l-.1-.1a1.8 1.8 0 1 1 2.6-2.6l.1.1a1.5 1.5 0 0 0 1.7.3h.1a1.5 1.5 0 0 0 .9-1.4v-.2a1.8 1.8 0 1 1 3.6 0v.1a1.5 1.5 0 0 0 .9 1.4 1.5 1.5 0 0 0 1.7-.3l.1-.1a1.8 1.8 0 1 1 2.6 2.6l-.1.1a1.5 1.5 0 0 0-.3 1.7v.1a1.5 1.5 0 0 0 1.4.9h.2a1.8 1.8 0 1 1 0 3.6h-.1a1.5 1.5 0 0 0-1.4.9z" /></>,
  calendario: <><rect x="3.4" y="5" width="17.2" height="15.6" rx="2.2" /><path d="M3.4 9.8h17.2M8.4 3v4M15.6 3v4" /></>,
  lapiz: <><path d="M4.2 19.8h3.4L18.4 9a2.4 2.4 0 0 0-3.4-3.4L4.2 16.4z" /><path d="M13.8 6.8l3.4 3.4" /></>,
  mas: <path d="M12 5.6v12.8M5.6 12h12.8" />,
  check: <path d="M5 12.6 9.8 17.4 19 6.6" />,
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  atras: <path d="M19 12H5M11 6l-6 6 6 6" />,
  chevron: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  alerta: <><path d="M12 4.4 21.2 20H2.8z" /><path d="M12 10.2v3.8" /><circle cx="12" cy="17.2" r=".9" /></>,
  basura: <><path d="M4.4 6.6h15.2" /><path d="M9 6.6V4.8a1.4 1.4 0 0 1 1.4-1.4h3.2a1.4 1.4 0 0 1 1.4 1.4v1.8" /><path d="M6.6 6.6 7.6 20a1.4 1.4 0 0 0 1.4 1.3h6a1.4 1.4 0 0 0 1.4-1.3l1-13.4" /></>,
  abonar: <><circle cx="12" cy="12" r="8.4" /><path d="M12 7.6v8.8M8.4 12.8 12 16.4l3.6-3.6" /></>,
  destello: <path d="M12 4.4l1.9 4.7 4.7 1.9-4.7 1.9L12 17.6l-1.9-4.7-4.7-1.9 4.7-1.9z" />,
  brujula: <><circle cx="12" cy="12" r="8.4" /><path d="M14.9 9.1 13.4 13.4 9.1 14.9l1.5-4.3z" /></>,
  chat: <path d="M20.4 12.4c0 4-3.8 7.2-8.4 7.2a9.8 9.8 0 0 1-2.7-.4l-5.7 1.6 1.7-4.2a6.7 6.7 0 0 1-1.7-4.2c0-4 3.8-7.2 8.4-7.2s8.4 3.2 8.4 7.2z" />,
  lluvia: <><path d="M7.4 15.2a4.2 4.2 0 0 1-.4-8.4 5.6 5.6 0 0 1 10.7 1.2 3.6 3.6 0 0 1-.5 7.2z" /><path d="M8.6 18v2.4M12 18.4v2.6M15.4 18v2.4" /></>,
}

export type NombreIcono = keyof typeof ICONOS

// Los datos guardados en localStorage traen emojis. Este mapa los traduce al
// vuelo para que nadie pierda lo que ya tenía registrado.
export const EMOJI_A_ICONO: Record<string, string> = {
  '🏠': 'casa', '🎓': 'birrete', '🛡️': 'escudo', '📱': 'telefono',
  '💰': 'ahorro', '🎯': 'diana', '🛒': 'carrito', '⛽': 'gasolina',
  '🍽️': 'plato', '🤖': 'chip', '📺': 'pantalla', '🎮': 'mando',
  '☁️': 'nube', '🏰': 'pelicula', '🏦': 'banco', '💳': 'tarjeta',
  '🚗': 'carro', '💊': 'salud', '🐾': 'huella', '📦': 'caja',
  '✈️': 'avion', '🎵': 'musica', '📚': 'libro', '🏋️': 'pesa',
  '💻': 'laptop', '🛋️': 'sofa', '🩺': 'salud', '🤝': 'personas',
  '📄': 'documento', '🛠️': 'herramienta', '💸': 'billete',
  '🐷': 'ahorro', '🛟': 'salvavidas', '💍': 'regalo', '📋': 'lista',
  '🏡': 'casa', '🎁': 'regalo', '📈': 'grafico', '📊': 'grafico',
}

// Acepta un nombre de icono o un emoji viejo y siempre devuelve algo válido.
export function nombreIcono(valor: string | undefined): string {
  if (!valor) return 'caja'
  if (valor in ICONOS) return valor
  return EMOJI_A_ICONO[valor] ?? 'caja'
}

export function Icono({
  nombre,
  size = 20,
  trazo = 1.7,
  style,
}: {
  nombre: string
  size?: number
  trazo?: number
  style?: React.CSSProperties
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={trazo}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0, ...style }}
    >
      {ICONOS[nombreIcono(nombre)]}
    </svg>
  )
}

// Las listas que ofrecen los formularios, por dominio.
export const ICONOS_PAGOS = [
  'casa', 'birrete', 'escudo', 'telefono', 'ahorro', 'diana', 'carrito',
  'gasolina', 'plato', 'chip', 'pantalla', 'mando', 'nube', 'pelicula',
  'banco', 'tarjeta', 'carro', 'salud', 'huella', 'caja', 'avion', 'musica',
  'libro', 'pesa',
]

export const ICONOS_DEUDAS = [
  'tarjeta', 'banco', 'carro', 'casa', 'birrete', 'telefono', 'laptop',
  'sofa', 'salud', 'personas', 'documento', 'avion', 'herramienta', 'billete',
]

export const ICONOS_AHORROS = [
  'banco', 'ahorro', 'diana', 'salvavidas', 'avion', 'casa', 'carro',
  'birrete', 'regalo', 'salud', 'caja', 'grafico',
]
