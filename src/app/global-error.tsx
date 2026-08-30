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
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#8A92A1"
               strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
               style={{ display: 'block', margin: '0 auto 16px' }} aria-hidden="true">
            <path d="M7.4 15.2a4.2 4.2 0 0 1-.4-8.4 5.6 5.6 0 0 1 10.7 1.2 3.6 3.6 0 0 1-.5 7.2z" />
            <path d="M8.6 18v2.4M12 18.4v2.6M15.4 18v2.4" />
          </svg>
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
