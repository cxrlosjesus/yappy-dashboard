'use client'

// Último recurso: si lo que revienta es el layout raíz, `error.tsx` no alcanza
// a montarse. Este reemplaza el documento entero, así que lleva <html> y <body>.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="es">
      <body style={{
        margin: 0, fontFamily: 'system-ui, sans-serif', background: '#F4F6F9',
        minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{ textAlign: 'center', padding: 24, maxWidth: 340 }}>
          <div style={{ fontSize: 34, marginBottom: 14 }}>🌧️</div>
          <div style={{ fontSize: 17, fontWeight: 800, color: '#14161A' }}>
            La app no pudo arrancar
          </div>
          <div style={{ fontSize: 13, color: '#6E7684', marginTop: 8, lineHeight: 1.55 }}>
            Tus datos están guardados en este dispositivo y no se tocaron.
          </div>
          <button
            onClick={reset}
            style={{
              marginTop: 22, padding: '13px 28px', borderRadius: 12, border: 'none',
              background: '#12203F', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  )
}
