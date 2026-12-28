# Mi Quincena — Guía del proyecto

> Documento de referencia para entender de qué va el proyecto, cómo funciona y cuál es su
> arquitectura. Escrito para leerse antes de tocar código.

---

## 1. Qué es

Panel financiero **personal** (un solo usuario: Carlos, Panamá), pensado como **PWA móvil**
instalable en el celular. No es un producto multi-usuario: no hay tabla de usuarios, no hay
roles, y la contraseña es una sola variable de entorno.

El objetivo es juntar en una sola pantalla plata que hoy vive dispersa en cinco lugares:

| Fuente | Qué aporta | Cómo entra |
|---|---|---|
| Correos de **Yappy** (`notificaciones@yappy.com.pa`) | Transferencias enviadas/recibidas y pagos | Gmail API → parser → Notion |
| Correos de **Tigo** (`facturacion@tigo.com.pa`) | Monto y vencimiento de la factura del celular | Gmail API → parser → Notion |
| Facturas electrónicas de **Super 99 / Ricamar** | Compras de súper **a nivel de producto** | Gmail → link a portal DGI → scraping HTML → Notion |
| Estado de cuenta del **banco** (TXT de la cuenta de ahorros) | Movimientos de tarjeta, transferencias, saldo | Subida manual → Vercel Blob → parser en memoria |
| **Pagos fijos quincenales** | Checklist de lo que toca pagar esta quincena | Semilla en código + edición del usuario en `localStorage` |

Encima de eso hay un **chat asesor financiero** (Groq / Llama 3.3 70B) que recibe el estado
real de la quincena en el system prompt y responde en español.

**Idioma:** todo el dominio, la UI, los comentarios y los nombres de variables están en
español (`monto`, `quincena`, `pagos`, `movimientos`). Mantener esa convención.

---

## 2. Stack

- **Next.js 14.2.5** — App Router, Server Components por defecto
- **React 18** + **TypeScript strict**
- **Notion** como base de datos (3 databases, vía `@notionhq/client` v2)
- **Vercel Blob** (`@vercel/blob`) — almacena el TXT del banco
- **Groq SDK** — chat asesor (`llama-3.3-70b-versatile`, streaming)
- **Vercel** — hosting + un cron diario
- **Sin framework de CSS.** Todo es `style={{}}` inline. No hay Tailwind, ni CSS Modules,
  ni un archivo `globals.css`. Los colores se repiten como constantes locales en cada
  componente.

**Dependencias declaradas pero sin usar en `src/`:** `@anthropic-ai/sdk` y
`@google/generative-ai`. Quedaron de experimentos previos; el chat terminó en Groq.

---

## 3. Arquitectura

### Diagrama general

```
                 ┌──────────────────────────────────────────────┐
   Gmail API ───▶│  src/lib/gmail-sync-logic.ts   (Yappy+Tigo)  │
   (OAuth        │  src/lib/super99-sync.ts       (Super 99)    │──▶ Notion
    refresh      └──────────────────────────────────────────────┘    (3 DBs)
    token)                          ▲                                   │
                                    │                                   │
   Portal DGI ──────────────────────┘                                   │
   (scraping HTML de la factura electrónica)                            │
                                                                        ▼
   TXT banco ──▶ Vercel Blob ──▶ src/lib/movimientos-parser.ts ──┐  src/lib/queries.ts
   (upload manual)                (parsea en cada request)       │  facturas-queries.ts
                                                                 │  compras-queries.ts
                                                                 ▼        │
                                        ┌────────────────────────────────────────┐
                                        │  Server Components (app/*/page.tsx)    │
                                        │  hacen fetch + agregan + calculan      │
                                        └────────────────────────────────────────┘
                                                          │ props
                                                          ▼
                                        ┌────────────────────────────────────────┐
                                        │  Client Components (_components/*.tsx) │
                                        │  filtros, gráficas, checklist, chat    │
                                        └────────────────────────────────────────┘
                                                          │
                                                localStorage (pagos fijos,
                                                checklist, meta de ahorro)
```

### Las tres capas

**`src/types/`** — Tipos del dominio, sin lógica. Un archivo por área:
`yappy.ts`, `movimientos.ts`, `pagos-fijos.ts`, `finanzas.ts`, `compras.ts`,
`recurrentes.ts`, `deudas.ts`, `ahorros.ts`.

**`src/lib/`** — Todo el acceso a datos y la lógica pesada. Nada aquí importa React.
Dos subfamilias:

- *Queries a Notion*: `notion.ts` (cliente singleton), `queries.ts` (Yappy),
  `facturas-queries.ts`, `compras-queries.ts`. Cada una tiene su función
  `pageToX(page)` que aplana la respuesta de Notion (`props['Campo']?.tipo?.…`)
  al tipo del dominio, con `?? valorPorDefecto` en cada campo.
- *Sincronización y parsing*: `gmail-sync-logic.ts`, `super99-sync.ts`,
  `movimientos-parser.ts`.
- *Cálculo puro*: `deudas-calc.ts` (amortización), `ahorros-calc.ts` (proyección de metas
  y agrupación por banco) y `quincenas.ts`
  (`getNextQuincena` / `getAllocacion`, extraídas de `PagosFijosClient`). Sin React, sin I/O.
- *Datos hardcodeados*: `pagos-fijos-data.ts` (semilla del checklist),
  `finanzas-data.ts` (plan financiero de la vista `/finanzas`),
  `recurrentes-data.ts` (**huérfano**, ya nadie lo importa).

**`src/app/`** — Rutas. El patrón es siempre el mismo:

```
page.tsx                → Server Component async, `export const dynamic = 'force-dynamic'`,
                          hace el fetch y **toda la agregación/cálculo**
_components/XClient.tsx → 'use client', recibe datos ya calculados por props,
                          solo maneja interacción (filtros, sheets, gráficas)
```

Ese reparto es deliberado: los cálculos pesados (agrupar por mes, detectar recurrentes,
proyecciones) viven en el server, el cliente solo pinta y filtra. Ver `app/movimientos/page.tsx`
como ejemplo canónico — hace ~130 líneas de agregación antes de pasar un objeto `ResumenData`
plano al cliente.

---

## 4. Mapa de rutas

### Módulos encendidos y apagados

`src/lib/modulos.ts` es el interruptor: una lista de `Modulo` con `activo: boolean`.
Apagar uno **no borra nada** — la página, el cliente y sus queries siguen en el repo; lo que
cambia es que el nav no lo pinta y `middleware.ts` redirige su ruta a `INICIO` (el primer
módulo activo). Volver a encenderlo es cambiar `false` por `true`, sin tocar más nada.

Hoy están activos **`/recurrentes`, `/deudas`, `/ahorros` y `/mis-gastos`**; el resto (dashboard, movimientos,
análisis, gastos, compras, finanzas, upload) está apagado. Por eso la tabla de abajo describe
rutas que existen pero que ahora mismo no se sirven.

`INICIO` es `/`: una **pantalla de inicio** (`_components/InicioClient.tsx`) que lista los tres
módulos activos como tarjetas, cada una con su número real leído de `localStorage` (saldo total
de deudas, total guardado en ahorros) y la fecha de la próxima quincena. Es el hub y el destino
de todo lo apagado. Lo consultan `middleware.ts`, `app/page.tsx`, `login/page.tsx` (a dónde
manda tras entrar) y el header de `PagosFijosClient` ("← Inicio"). Las rutas `/api/*` **no** se filtran, para no romper las que
usan los módulos activos (`/api/chat-pagos`, `/api/facturas`).

### Páginas

| Ruta | Render | Fuente de datos | Componente cliente |
|---|---|---|---|
| `/` | redirect | — | → `/dashboard` |
| `/login` | client | POST a `/api/auth/login` | `login/page.tsx` |
| `/dashboard` | server, dynamic | Notion Yappy (`getResumen`) | `DashboardClient` |
| `/movimientos` | server, dynamic | TXT banco | `ResumenClient` (resumen del mes en curso) |
| `/analisis` | server, dynamic | TXT banco | `MovimientosClient` (análisis profundo por mes) |
| `/gastos` | server, dynamic | Notion Yappy + TXT banco | `GastosClient` (gasto total mes a mes) |
| `/recurrentes` | server, dynamic | `PAGOS_FIJOS` + Notion Facturas | `PagosFijosClient` (checklist quincenal) |
| `/finanzas` | server, estático | `PLAN_FINANCIERO` (constante) | `FinanzasClient` |
| `/deudas` | server, estático | `localStorage` (cliente) | `DeudasClient` (deudas + proyección de pago) |
| `/ahorros` | server, estático | `localStorage` (cliente) | `AhorrosClient` (cuentas de ahorro por banco) |
| `/mis-gastos` | server, estático | `localStorage` (cliente) | `GastosBancoClient` (análisis del estado de cuenta en Excel) |
| `/compras` | server, dynamic | Notion Compras | `ComprasClient` (Super 99 por producto) |
| `/upload` | server, dynamic | `GET /api/upload-movimientos` | `UploadClient` |

> `/recurrentes` **no** renderiza `RecurrentesClient`. La ruta se quedó con el nombre viejo
> pero ahora muestra el checklist de pagos fijos. `RecurrentesClient.tsx` y
> `lib/recurrentes-data.ts` están huérfanos.

### API

| Endpoint | Método | Auth | Qué hace |
|---|---|---|---|
| `/api/auth/login` | POST | pública | Compara password con `AUTH_SECRET`, setea cookie `session` (30 días, httpOnly) |
| `/api/auth/google` | GET | cookie | Arranca el OAuth de Gmail (`redirect_uri` hardcodeado a `localhost:3000`) |
| `/api/auth/google-callback` | GET | cookie | Canjea el code y **muestra el refresh_token en pantalla** para copiarlo al `.env.local` |
| `/api/transactions` | GET | cookie | `getResumen()` de Notion |
| `/api/transactions/[id]` | PATCH | cookie | Actualiza `categoria` y/o `concepto` de una transacción |
| `/api/sync` | POST | header `x-sync-secret` | Ingesta externa: acepta una o varias transacciones y las crea en Notion |
| `/api/gmail-sync` | GET | `Bearer AUTH_SECRET` | **Target del cron.** Corre `runGmailSync()` (Yappy + Tigo) |
| `/api/sync-now` | POST | cookie (middleware) | Mismo `runGmailSync()`, pero desde el botón del dashboard |
| `/api/cron` | GET | `Bearer AUTH_SECRET` | Versión vieja que duplica solo la mitad Yappy. **Ya no lo llama nadie** |
| `/api/sync-supermercado` | POST | cookie | `syncSuper99()`. `maxDuration = 60` |
| `/api/facturas` | GET | cookie | Lista facturas de Notion |
| `/api/debug-dgi` | GET | cookie | Devuelve el HTML crudo de una factura DGI. Herramienta de desarrollo |
| `/api/clasificaciones` | GET/POST/DELETE | cookie | CRUD de overrides de categoría sobre `data/overrides.json` |
| `/api/upload-movimientos` | GET/POST | cookie | Sube el TXT a Vercel Blob y borra los anteriores |

---

## 5. Autenticación

**Las páginas de los tres módulos activos son públicas: no piden contraseña.** No guardan nada
en el servidor —todo vive en el `localStorage` de cada navegador— así que cada quien ve lo suyo
y no hay nada de nadie detrás de una clave. Eso permite que otra persona (la mamá del dueño)
use la app abriendo el link, sin compartir credenciales.

El resto sigue igual: una contraseña, una cookie, sin usuarios ni sesiones reales.

- `src/middleware.ts` intercepta todo salvo estáticos. El orden importa:
  1. `esPublica()` — login y los endpoints con verificación propia por header.
  2. Módulo apagado → redirect a `INICIO` (antes de pedir sesión, para no mandar a login
     por algo que ni está activo).
  3. `esPaginaAbierta()` — `/`, `/recurrentes`, `/deudas`, `/ahorros` pasan sin sesión.
     **Nunca deja pasar `/api/*`**, y esa guarda es deliberada.
  4. Todo lo demás: cookie `session` contra `AUTH_SECRET`, o redirect a `/login`.
- **`esPublica()` compara exacto o con `/` de por medio, no por prefijo.** Con `startsWith`
  suelto, `/api/sync` dejaba públicos también `/api/sync-now` y `/api/sync-supermercado`
  —que no validan nada por su cuenta y disparan una lectura de Gmail y una escritura en
  Notion—. Era un agujero real; si alguien vuelve a tocar esto, que no lo reintroduzca.
- Los endpoints que no están en `PUBLIC_PATHS` **no validan nada por sí mismos**
  (`/api/transactions`, `/api/sync-now`, `/api/upload-movimientos`, `/api/chat-pagos`,
  `/api/clasificaciones`…) y dependen 100% del middleware.
- **Consecuencia de abrir las páginas:** el chat asesor está escondido en `PagosFijosClient`
  (su endpoint sigue cerrado y gasta créditos de Groq), y `/recurrentes` dejó de leer las
  facturas de Notion, así que ya no es `force-dynamic`.
- **Las semillas se vaciaron.** `PAGOS_FIJOS` y `CUENTAS_AHORRO` son `[]`; las listas del
  primer usuario quedaron como `PAGOS_EJEMPLO` / `CUENTAS_EJEMPLO` y solo se usan para migrar:
  si el navegador no tiene la lista guardada **pero sí tiene claves `checklist_*`**, es alguien
  que ya venía usando la app y se le restaura; uno nuevo arranca vacío. `ingreso_quincenal`
  arranca en `0` por lo mismo — no hay valor por defecto honesto para un desconocido.

Volver a poner contraseña es revertir `PAGINAS_ABIERTAS` a un `Set` vacío.

## 6. Bases de datos en Notion

Tres databases separadas. Los nombres de propiedad son **exactamente** estos (con tildes y
espacios); si cambian en Notion, se rompe el mapeo silenciosamente porque todo usa `?? default`.

### `NOTION_DATABASE_ID` — Transacciones Yappy

`Descripción` (title, contiene el **código de confirmación** `XXXXX-12345678` y sirve de clave
anti-duplicados) · `Tipo` (select: Recibido/Enviado/Pago) · `Monto` (number) · `Fecha` (date) ·
`De / Para` (rich_text) · `Asunto Email` (rich_text) · `Estado` (select) · `Notas` (rich_text) ·
`Categoria` (select: Personal/Encargo/Colecta) · `Concepto` (rich_text).

`getTransacciones()` **pagina** (Notion devuelve máx. 100 por llamada) — es la única query que
lo hace.

`Categoria` es clave para los cálculos: **Encargo** y **Colecta** son plata que solo pasa por la
cuenta (le pagaron para comprar algo, o juntó plata de varios). Se excluyen de los totales de
gasto en `/dashboard` y `/gastos`.

### `NOTION_FACTURAS_DB_ID` — Facturas de servicios

`Servicio` (title) · `Monto` · `Vencimiento` (date) · `Mes` (rich_text) · `Estado`
(select: Pendiente/Pagado) · `Email ID` (rich_text, id del mensaje de Gmail para deduplicar).

Hoy solo se llena con Tigo. `PagosFijosClient` la cruza por nombre de servicio: si hay factura
para un pago fijo, **el monto real de la factura reemplaza al hardcodeado**.

### `NOTION_COMPRAS_DB_ID` — Compras de supermercado

`Nombre` (title, `"Super 99 — DD/MM/YYYY"`) · `Fecha` · `Total` · `Metodo Pago` (select) ·
`Email ID` · `CUFE` · `Items JSON` (rich_text) · `Items Count` (number).

El detalle de productos se guarda **serializado como JSON en un rich_text**, partido en chunks
de 1900 caracteres (`chunkText()`) porque Notion limita cada bloque de texto a 2000. Al leer se
reconcatenan los `plain_text` y se hace `JSON.parse` dentro de un `try/catch` silencioso.

---

## 7. Flujos de sincronización

Los tres comparten el mismo `getAccessToken()` (copiado cuatro veces: `gmail-sync-logic.ts`,
`super99-sync.ts`, `api/cron/route.ts`, `api/debug-dgi/route.ts`) — intercambian
`GOOGLE_REFRESH_TOKEN` por un access token en cada corrida.

### A. Yappy (`runGmailSync`, parte 1)

1. Lee **todas** las transacciones existentes de Notion y arma un `Set` de códigos de confirmación.
2. Calcula desde cuándo buscar: la fecha de la última transacción menos un día, o 2 días atrás
   (lo que sea más reciente).
3. `gmail.messages.list` con `from:notificaciones@yappy.com.pa after:YYYY/MM/DD`, máx. 50.
4. Por cada mensaje pide solo los headers `Subject`/`Date` y usa el **`snippet`** (no el cuerpo).
5. `parsearTransaccion()` decide el tipo por texto literal del snippet:
   `"Te enviaron"` → Recibido, `"Pagaste"` → Pago, `"Enviaste"` → Enviado. Luego saca monto,
   contraparte y mensaje con regex.
6. Descarta si el código de confirmación ya existe. Crea el resto en Notion.

**Frágil por diseño:** todo depende de las frases exactas del correo de Yappy y de que el
snippet no se trunque. Si Yappy cambia el texto, el parser devuelve `null` y no entra nada
(falla en silencio, sin error).

### B. Tigo (`runGmailSync`, parte 2)

Busca los últimos 5 correos de `facturacion@tigo.com.pa`, decodifica el cuerpo base64url
(`extractBody` baja recursivamente por `payload.parts`), y saca monto (`B/. 12.55`) y fecha
(`"Pagar Antes de: 15 de mayo de 2026"`, con el mapa `MESES_ES`). Deduplica por `Email ID` y por
vencimiento. Hace `break` tras la primera factura nueva.

### C. Super 99 (`syncSuper99`)

1. Dos búsquedas en Gmail (remitentes de Ricamar + texto libre), deduplicadas por id.
2. Salta el correo si ya hay una compra con ese `Email ID` **y** `items_count > 0`
   (así reintenta las que quedaron vacías).
3. Del cuerpo extrae la URL del portal DGI (`dgi-fep.mef.gob.pa/Consultas/FacturasPorQR…`).
4. **Hace fetch del portal público de la DGI y parsea el HTML con regex** (`<tr>` / `<td>`).
   La tabla tiene 13 columnas fijas: se usan la 0 (línea), 2 (descripción), 4 (cantidad),
   5 (precio unitario) y 12 (total). Timeout de 15s, User-Agent de navegador.
5. `categorizar()` clasifica cada producto por keywords en cascada — el **orden importa**:
   alcohol → medicamentos → higiene → mascotas → bebidas → **comida** (default).
6. Crea o actualiza la página en Notion. Cada error se cuenta y se sigue (`errores++`).

### D. Cron

`vercel.json` define **un** cron: `GET /api/gmail-sync` a las `0 8 * * *` (08:00 UTC, plan
Hobby de Vercel = máximo 1 al día). Super 99 **no** está en el cron: se dispara a mano con el
botón de `/compras`.

---

## 8. Dominio: quincenas y pagos fijos

Es la parte con más lógica del proyecto y vive casi toda en `PagosFijosClient.tsx`.

**Estructura de la vista**: barra compacta fija que aparece al bajar (`scrolled`)
· header oscuro con **un solo número protagonista** ("en mano ahora") y el progreso en dinero y
en conteo · **una sola hoja blanca** con las secciones separadas por hairlines (nada de una tarjeta
por sección) · el resumen de deudas como fila delgada dentro de esa hoja ·
`ResumenFinanciero` detrás de un enlace de texto, plegado por defecto · toast · chat.

En cada fila **el emoji es la casilla**: al marcar se vuelve un círculo verde con ✓, y la nota
desaparece. Evita dos columnas de iconos por fila.

Detalles de interacción: `cargo_bancario` arranca plegada (son centavos automáticos), y una
sección **se pliega sola al completarla** — solo en ese momento, para no pelear con el usuario
si la vuelve a abrir.

**Los días de quincena se configuran** en Ajustes (el engranaje del inicio) y viven en
`lib/config.ts` → `localStorage` clave `config_app`. Por defecto **12 y 26**. Los días se
normalizan siempre (enteros, 1–31, en orden) y en meses cortos se recortan al último día,
igual que un `dia_cobro`. Se pasan como parámetro `dias` a `getNextQuincena`,
`avanzarQuincenas`, `getAllocacion`, `cuotasDeudasQuincena` y `proyectarAhorro` — ninguna
los asume. Con los valores por defecto:

```ts
getNextQuincena(hoy):  día ≤ 12 → 12 de este mes
                       día ≤ 26 → 26 de este mes
                       si no    → 12 del mes siguiente
```

El id de quincena (`YYYY-M-D`) es la llave de todo el estado en `localStorage`.

**Prorrateo de suscripciones (`getAllocacion`, en `lib/quincenas.ts`).** La fecha del próximo
cobro se calcula **desde la quincena, no desde hoy**: lo que una quincena debe apartar no
puede depender del día en que abras la app. Calcularlo desde hoy hacía que al mirar la
quincena siguiente se omitieran los cobros que aún no habían pasado (305 de 365 días del
año el total salía corto, hasta $18.86). Los días de cobro 29/30/31 se recortan al último
día del mes, igual que en el cronograma de deudas.

Consecuencia del modelo: **toda quincena aporta la mitad de cada suscripción** — 24
quincenas × ½ = los 12 cobros del año, exactos.

**Detalle original.** Los pagos con `dia_cobro` (suscripciones y
cargos bancarios) no se pagan de una: se **aparta la mitad en cada una de las dos quincenas
anteriores** a la fecha de cobro. La función construye las quincenas candidatas alrededor del
próximo cobro, toma las dos últimas anteriores a esa fecha, y si la quincena actual es una de
ellas devuelve `monto / 2` más la fecha de cobro para mostrarla como nota
(*"Para cobro del 10 May"*). Si no, el ítem no aparece esa quincena.

Los pagos sin `dia_cobro` (transferencias, ahorro, variables) entran completos cada quincena.

**Categorías** (`PagoFijoCategoria`), en este orden de despliegue:
`transferencia` → `deuda` → `ahorro` → `variable` → `suscripcion` → `cargo_bancario`.
`deuda` no se puede crear desde el editor de pagos fijos: se sintetiza desde `deudas_lista`.

**Lo que el usuario puede hacer:** marcar/desmarcar pagos (con toast que muestra cuánto lleva
pagado y cuánto le queda "en mano"), colapsar secciones, y entrar a modo edición para agregar,
editar o borrar pagos — incluyendo **gastos temporales** con `quincenas_restantes`, que se
decrementan solos al cambiar de quincena y desaparecen al llegar a 0.

**Ingreso por quincena:** cada quincena tiene **su propio monto** (`config.ingresos`, emparejado
por índice con `dias_quincena`). No tienen que ser iguales — se cobra 285 el 12 y 300 el 26, por
decir algo. `ingresoDeQuincena(config, fecha)` resuelve cuál toca comparando contra el primer día
**ya recortado al mes**, porque en febrero una quincena el 30 cae el 28 y si no, no coincidiría.
`ingresoMensual(config)` suma las dos y es lo que usa `/deudas` para el porcentaje. `leerConfig()`
migra el `ingreso_quincenal` viejo repartiéndolo igual en ambas. `ChatPagos` lo recibe por props y
lo manda en el POST, porque `/api/chat-pagos` no puede leer `localStorage`.

### Estado en `localStorage`

| Clave | Contenido |
|---|---|
| `pagos_fijos_lista` | La lista editada de `PagoFijo[]`. **Pisa la semilla de `pagos-fijos-data.ts`** una vez que existe |
| `checklist_<YYYY-M-D>` | Array de ids marcados en esa quincena. Uno por quincena; nunca se borran → forman el historial |
| `ultima_quincena` | Id de la última quincena vista, para disparar el decremento de gastos temporales |
| `meta_ahorro_quincenal` | Meta de ahorro editable (`ResumenFinanciero`) |
| `deudas_lista` | `Deuda[]`. La consumen `/deudas` y la fila `ResumenDeudas` de pagos fijos |
| `cuentas_ahorro` | `CuentaAhorro[]`. La consumen `/ahorros` y la fila `ResumenAhorros`. **Es la fuente de verdad del saldo y la meta** que el checklist pinta bajo cada ítem de ahorro; el `acumulado` de `pagos-fijos-data.ts` ya no manda |

`ResumenFinanciero` recorre `localStorage` buscando claves `checklist_*` para reconstruir el
historial de las últimas 8 quincenas y calcular la "salud financiera"
(≥20% ahorro = Excelente, ≥10% = Buena, resto = Por mejorar).

**Implicación:** toda la configuración de pagos fijos es **local al navegador**. No se
sincroniza entre dispositivos y se pierde si se limpia el sitio. Notion solo guarda
transacciones, facturas y compras.

### Deudas (`/deudas`)

Módulo aparte del checklist, con su propia lista en `localStorage` (`deudas_lista`).
Cada `Deuda` guarda saldo actual, pago mensual, tasa anual (0 = sin interés), y opcionalmente
monto original, día de pago y acreedor.

Toda la matemática vive en **`lib/deudas-calc.ts`** (puro, sin React ni I/O):

- `calcularProyeccion(saldo, pagoMensual, tasaAnual, { desde, diaPago, extra })` amortiza mes a
  mes — `interes = saldo * (tasa/100/12)`, el resto va a capital — hasta que el saldo llega a 0,
  con tope de 600 iteraciones. Devuelve meses, fecha final, intereses totales y el cronograma
  completo.
- Si el abono **no cubre ni el interés del primer mes**, devuelve `nuncaTermina: true` en vez de
  iterar. La UI lo muestra como aviso rojo.
- Las fechas de cuota respetan el `dia_pago` y **se recortan al último día del mes** (31 en
  febrero → 28/29), no desbordan al mes siguiente.
- `resumenDeudas()` agrega todas las deudas: saldo total, cuota mensual, `fechaLibertad`
  (la deuda que termina más tarde) y `algunaSinFin`.
- `ordenarEstrategia()` ordena por avalancha (mayor tasa) o bola de nieve (menor saldo).

En la UI: `DeudasClient` lista, edita y proyecta; el simulador **"¿y si abono de una?"** toma un
monto libre (con atajos de $25/$50/$100/$200), lo descuenta del saldo vía el 4º parámetro
`abonoUnico` de `proyectarDeuda`, y compara contra la proyección base: saldo antes → después,
meses que te adelantas e intereses que te ahorras. El cronograma de abajo refleja esa misma
simulación. Un botón abre el modal de "Registrar abono" **precargado con ese monto**, así que
simular y abonar de verdad son dos toques. Casos que cubre: el abono salda la deuda completa
(`meses: 0`), el abono no alcanza y la deuda sigue sin bajar, y el inverso — una deuda que
`nuncaTermina` y que con el abono sí queda pagable.

El **saldo se corrige en línea** desde la cabecera del detalle (botón "✏️ Corregir"), sin abrir
el formulario completo — es para cuadrar con lo que dice el banco, no para registrar un pago.
Todo cambio queda anotado en `abonos` como `{ tipo: 'ajuste' }` con el delta aplicado, así que
el saldo nunca se mueve sin dejar rastro. `AbonoDeuda.monto` es **cuánto bajó el saldo**:
negativo significa que subió, y solo pasa en ajustes (el historial lo pinta en rojo con `+`).
`tipo` es opcional porque los registros viejos no lo traen — ausente equivale a `'abono'`.

`ResumenDeudas` es la tarjeta compacta que aparece dentro de `/recurrentes` y enlaza aquí.

Una deuda puede ser **mensual o quincenal** (`Deuda.frecuencia`, ausente = mensual).
`pago_mensual` **siempre guarda el total del mes**, aunque se pague quincenal: toda la
amortización trabaja en meses. El formulario captura lo que la persona paga de verdad y lo
duplica al guardar; `cuota(d)` hace el camino inverso para mostrarlo. Una deuda quincenal
**no se prorratea por `dia_pago`** —cae en las dos quincenas por definición, no hay un cobro
único que anticipar.

**Las deudas SÍ entran en el checklist quincenal**, en su propia sección `deuda`: cada una
aporta la mitad de su cuota mensual (o el prorrateo por `dia_pago`, igual que una suscripción)
y cuenta en el total, en la barra de progreso y en "en mano". Una deuda con saldo 0 desaparece,
y la última cuota se recorta para no pedir más de lo que queda.

Se leen de `deudas_lista` al montar y se releen con el evento `storage`, así que agregar una
deuda en `/deudas` se refleja en `/recurrentes` sin recargar. **No se escriben nunca** en
`pagos_fijos_lista`: la lista editable y las deudas son dos fuentes distintas que se combinan
solo al construir los ítems.

---

## 9. Parser del estado de cuenta (`movimientos-parser.ts`)

El archivo del banco es un TXT separado por `;` con 6 columnas:
`fecha ; referencia ; descripción ; cargos ; pagos ; saldo`.

- `cargos` negativo = gasto, `pagos` positivo = ingreso.
- **`referencia === '46'` significa movimiento de tarjeta.** Es la señal que separa gasto con
  tarjeta de transferencia, y se usa en casi todos los cálculos (`esTarjeta && esGasto`).
- `extractMerchant()` corta el sufijo de la tarjeta (`-4187-…`) para quedarse con el nombre
  limpio del comercio.
- `categorize()` aplica primero reglas duras (transferencias, interés, cargos del banco) y
  después `CATEGORY_RULES`, una lista de `{ words[], cat }` que se evalúa **en orden**. Default
  `'Otro'`.
- Encima de eso se aplican los **overrides manuales** de `data/overrides.json`, que el usuario
  edita desde `/analisis` (sheet de categoría → `POST /api/clasificaciones`).

**Origen del archivo:** primero intenta Vercel Blob (prefijo `movimientos/`, toma el más
reciente); si no hay `BLOB_READ_WRITE_TOKEN` o falla, cae al filesystem local buscando en
`D:/core/Downloads` archivos `ULTIMOS-MOVIMIENTOS-CUENTA-DE-AHORROS-*.txt`. Esa ruta está
**hardcodeada** para la máquina del dueño.

El TXT **nunca se persiste parseado**: se re-descarga y re-parsea en cada request de
`/movimientos`, `/analisis` y `/gastos`. Por eso las tres son `force-dynamic`.

Al subir un archivo nuevo, `POST /api/upload-movimientos` lo guarda con nombre canónico y
**borra todos los blobs anteriores** del prefijo.

---

## 10. Variables de entorno

```bash
AUTH_SECRET             # contraseña del panel + secret de cron/sync. Todo en una
NOTION_TOKEN            # integración de Notion
NOTION_DATABASE_ID      # DB de transacciones Yappy
NOTION_FACTURAS_DB_ID   # DB de facturas
NOTION_COMPRAS_DB_ID    # DB de compras Super 99
GOOGLE_CLIENT_ID        # OAuth de Gmail (scope: gmail.readonly)
GOOGLE_CLIENT_SECRET
GOOGLE_REFRESH_TOKEN
GROQ_API_KEY            # chat asesor
BLOB_READ_WRITE_TOKEN   # solo en Vercel; si falta, el parser cae al filesystem
NEXT_PUBLIC_APP_URL     # opcional, usado por /upload para llamarse a sí mismo
```

Para regenerar el refresh token hay dos caminos: `node scripts/get-token.mjs` (levanta un
servidor en `:3333` y lo imprime en consola) o `/api/auth/google` en local.

---

## 11. Comandos

```bash
npm run dev     # http://localhost:3000
npm run build
npm run start
npm run lint
npx tsc --noEmit    # el chequeo de tipos que realmente se usa
```

---

## 12. Deuda técnica y rarezas conocidas

Cosas reales del repo, para no tropezar ni "arreglar" lo que es intencional:

1. **`{src/…`** — un árbol de carpetas vacías creado por una expansión de llaves que Windows no
   interpretó. Basura, se puede borrar.
2. **`/api/clasificaciones` escribe en el filesystem** (`data/overrides.json`). Funciona en
   local; en Vercel el FS es efímero y de solo lectura → los overrides **no persisten en
   producción**.
3. **`/api/cron` está muerto.** Duplica la mitad Yappy de `gmail-sync-logic.ts`. El cron real
   apunta a `/api/gmail-sync`.
4. **Huérfanos:** `_components/RecurrentesClient.tsx` y `lib/recurrentes-data.ts` no los importa
   nadie.
5. **`getAccessToken()` está copiado 4 veces.** Candidato obvio a extraer a `lib/google-auth.ts`.
6. **OAuth con `redirect_uri` hardcodeado** a `http://localhost:3000` en `/api/auth/google` y su
   callback → solo sirve en local.
7. **`/api/auth/google*` no está en `PUBLIC_PATHS`**, así que el middleware exige sesión antes de
   poder autorizar Gmail.
8. **`getCompras()` (100) y `getFacturas()` (20) no paginan.** Solo `getTransacciones()` lo hace.
9. **El ingreso quincenal** ahora sale de `INGRESO_QUINCENAL` en `pagos-fijos-data.ts`
   (lo importan `PagosFijosClient`, `DeudasClient` y `api/chat-pagos`), pero
   `finanzas-data.ts` todavía tiene su propio `860` sin sincronizar.
10. **`tsconfig.tsbuildinfo` no está en `.gitignore`** y aparece como untracked.
11. **`@anthropic-ai/sdk` y `@google/generative-ai`** están instalados pero no se usan.
12. **`/api/debug-dgi` devuelve HTML crudo** de la DGI — herramienta de desarrollo, no una ruta
    de producto.
13. **Hay red de seguridad para errores de render.** `app/error.tsx` (por segmento),
    `app/global-error.tsx` (layout raíz) y `app/not-found.tsx`. Muestran una pantalla del
    mismo lenguaje visual con "Reintentar" (`reset()`) en vez del stack de Next, y aclaran
    que los datos de `localStorage` no se tocaron. `/recurrentes` además envuelve
    `getFacturas()` en try/catch: si Notion no responde el checklist carga igual con los
    montos de la semilla, porque las facturas solo sirven para pisar el monto de Tigo.
14. **Los errores se tragan mucho.** `try {} catch {}` vacío en el parseo de Notion, en el
    `localStorage` y en la lectura del Blob. Es deliberado (que la vista no se caiga), pero
    dificulta diagnosticar.
15. **El `manifest.json` referencia `/icon-192.png` y `/icon-512.png` que no existen** en
    `public/`.

---

## 12b. Gastos (`/mis-gastos`)

Analiza el **Estado de cuenta en Excel** de Banco General. No confundir con `/gastos` ni
`/analisis`, que están apagados y leen otra fuente (Notion y el TXT de últimos movimientos).

- **El archivo nunca sale del navegador.** `lib/estado-cuenta-parser.ts` lo descomprime con
  `fflate` y lee las celdas ahí mismo. El número de tarjeta, el de cuenta y el nombre del titular
  se descartan antes de guardar.
- **Un traspaso "ENTRE CUENTAS" no es gasto ni ingreso**, es plata propia que cambia de cuenta.
  Es la diferencia clave con `movimientos-parser.ts`, que cuenta toda transferencia recibida
  como ingreso.
- **El período sale del título del archivo**, no de las fechas: el corte incluye el día 1 del mes
  siguiente. Volver a subir un mes lo reemplaza.
- **La fecha es la de registro en el banco**, que puede ir días después de la compra. Por eso no
  hay análisis por día de la semana.
- Categorías: reglas en `lib/gastos-calc.ts` (`REGLAS`, gana la primera) y encima las
  correcciones del usuario, por comercio.
- Claves en `localStorage`: `gastos_estados` (un `EstadoCuenta` por mes) y `gastos_categorias`.

## 13. Convenciones al escribir código aquí

- Español en nombres de dominio, comentarios y UI.
- Server Component hace los cálculos → Client Component recibe datos planos y solo interactúa.
- Estilos inline, mobile-first, contenedor `maxWidth: 480, margin: '0 auto'`.
- Azul de marca `#0057FF` (themeColor de la PWA); fondo `#f5f5f5`. El resto de pantallas
  todavía repite sus colores como constantes locales.
- **Los cuatro módulos vivos usan `lib/colores.ts`**, un sistema medido. Tres reglas lo ordenan:
  1. **Verde y rojo son estado** (pagado, positivo, alerta) y por eso **no** aparecen en la
     paleta de categorías. Antes Ahorro era verde y Deudas roja, y chocaban con el verde de
     "pagado".
  2. **No hay bloque oscuro.** Los headers son del mismo tono que la página (`canvas`); el peso
     lo dan el tamaño y la tinta, no un fondo saturado. El único oscuro que queda es `acento`,
     para botones primarios, el toast y el botón del chat.
  3. Los valores están medidos, no elegidos a ojo: la paleta categórica pasa el validador de
     `dataviz` (ΔE visión normal 19.6 sobre un piso de 15; ΔE daltonismo 9.1 sobre 8) y los 15
     pares texto/fondo pasan WCAG 2.2 AA, con el ratio anotado al lado de cada token.
  Si tocas un color, **vuelve a correr las dos validaciones**; no lo ajustes a ojo.

- **No se usan emojis en la interfaz.** `_components/Iconos.tsx` tiene el set: ~45 iconos SVG de
  trazo dibujados en una retícula de 24×24, sin relleno y con `currentColor`, así que heredan el
  color del contexto. Se usan con `<Icono nombre="casa" size={20} />`. Los emojis se veían de
  app de mensajería y además cada sistema operativo los pinta distinto.
  El campo del dominio se sigue llamando `emoji` (en `PagoFijo`, `Deuda`, `CuentaAhorro`) porque
  eso es lo que hay guardado en `localStorage` de la gente; ahora almacena un **nombre de icono**.
  `nombreIcono()` traduce al vuelo los emojis viejos con el mapa `EMOJI_A_ICONO`, así que nadie
  pierde lo que ya tenía registrado. Las listas que ofrecen los formularios son `ICONOS_PAGOS`,
  `ICONOS_DEUDAS` e `ICONOS_AHORROS`.
- Los montos llevan `fontVariantNumeric: 'tabular-nums'` (`CIFRAS`) para que las columnas de
  dinero alineen.
- Montos siempre con `toLocaleString('es-PA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })`
  — hay una función `fmt()` local casi en cada componente.
- Fechas en formato `YYYY-MM-DD` como string; al construir `Date` desde una fecha suelta se usa
  `new Date(s + 'T12:00:00')` para evitar corrimientos de zona horaria.
- Toda página que lea Notion o el Blob necesita `export const dynamic = 'force-dynamic'`.
- Al leer una propiedad de Notion, siempre `?? valorPorDefecto`.
