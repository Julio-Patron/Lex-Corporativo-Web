# Versión final del sitio y pasarela de pagos (Stripe) — Diseño

Fecha: 19 de octubre de 2026 · Estado: borrador para revisión del responsable
Base: `ESPECIFICACION-SITIO-WEB.md` §4, §5.1, §5.4, §5.5, §7, §8, §9, §12.

## 1. Objetivo

Dejar el sitio listo para la **Fase 1 (venta y descarga)** sin abrirla todavía:

1. La interfaz de la versión final (portada en modo venta, `/precios`, `/descargar`, `/comprar/gracias`).
2. La pasarela de pagos con Stripe Checkout, webhook y emisión de la clave de licencia, lista para conectarse con las claves de la cuenta **Lex Corporativo**.
3. La importación del instalador (`.exe`) y su manifiesto desde los GitHub Releases de `Julio-Patron/Lex-Corporativo-Desktop-app`.

Producción sigue en **Fase 0** hasta que exista instalador firmado (§2, §12). Todo lo comercial se puede probar en entornos de vista previa con claves de prueba.

## 2. Decisiones tomadas

| # | Decisión | Fuente |
| --- | --- | --- |
| D1 | Modelo: **licencia por estación, pago único**, con 12 meses de actualizaciones. Sin tokens ni suscripción. | Responsable (19-oct); §5.4 |
| D2 | Cuenta de Stripe: **Lex Corporativo** (`acct_1TEDL8LD7ZTdXUc4`). Su catálogo actual (suscripciones Junior/Profesional/Despacho y paquetes de tokens) **no se usa ni se modifica**; se crean productos nuevos, primero en modo test. | Responsable (19-oct) |
| D3 | Arquitectura: Astro con adaptador `@astrojs/vercel` 8.x. Las páginas siguen prerenderizadas; sólo las rutas de API y `/comprar/gracias` se ejecutan en servidor. | W6; enfoque A aprobado |
| D4 | IVA: precios registrados en Stripe **con IVA incluido** (`tax_behavior: inclusive`); la página muestra el desglose al 16 %. `automatic_tax` **apagado** (no hay registro fiscal en Stripe Tax). CFDI 4.0 manual en Fase 1. | §8, W9 |
| D5 | Entrega: clave de licencia Ed25519 (§8). Guardar el pedido y enviar el correo se resuelven con adaptadores; el adaptador inicial sólo registra en logs (sin la clave). La clave se muestra en `/comprar/gracias`. | Recomendación aceptada |
| D6 | Descarga **pública** desde `/descargar` con versión, firma y SHA-256 leídos del manifiesto; la licencia es un derecho contractual hasta la Fase 2 (§8). | §5.5, §8 |
| D7 | Distribución temprana del binario: GitHub Releases del repositorio de la app (`releases/download/v<versión>/<archivo>`). | W7 |

## 3. Modo comercial (candado de fase)

Una sola función decide qué se construye: `getCommerceMode()` en `src/lib/commerce-mode.ts`.

| Modo | Condición | Efecto |
| --- | --- | --- |
| `off` | `sitePhase` = 0 y sin vista previa | Sitio actual de Fase 0. No existen rutas comerciales ni de API. |
| `preview` | `COMMERCE_PREVIEW=1` **y** `VERCEL_ENV` ≠ `production` | Sitio de Fase 1 completo con claves de prueba, para revisión. |
| `live` | `sitePhase` ≥ 1 (el validador ya exige instalador firmado, firmante, huella y URL) | Sitio de Fase 1 en producción. |

- Las páginas comerciales viven en `src/commerce/pages/` (fuera de `src/pages/`) y una integración local en `astro.config.mjs` las inyecta con `injectRoute` sólo en `preview` o `live`. Así la build de Fase 0 no contiene páginas ni endpoints de venta, y `verify-links` sigue comprobando todo lo que se publica.
- `validate-manifests.mjs` añade una regla: `COMMERCE_PREVIEW=1` con `VERCEL_ENV=production` hace fallar la build.

## 4. Interfaz de la versión final

Mismo sistema visual de la remodelación (tokens, escala tipográfica, columna de títulos de 4 + contenido de 8).

**Encabezado (modo venta).** Enlaces: Cómo funciona · Corpus · Privacidad · Precios. Acción principal: **Comprar licencia** (→ `/precios`). Acción secundaria de texto: **Descargar** (→ `/descargar`).

**Portada (modo venta).** Cambios respecto a la Fase 0:
- Portada: «Comprar licencia» y «Ver cómo funciona».
- Nueva franja de **evidencia del producto** (§5.1.8), sólo con release firmada: versión, fecha de publicación, corpus, editor de la firma, SHA-256 abreviado y enlace a notas de versión.
- El cierre de lista de espera se sustituye por un **resumen de precios** (tres planes, enlace a `/precios`) y requisitos del equipo.

**`/precios`.** Tres planes en columnas, sin tarjetas decorativas:

| Plan | Estaciones | Compra |
| --- | --- | --- |
| Estación | 1 a 2 | Checkout con selector de cantidad |
| Equipo | 3 a 10 | Checkout con selector de cantidad |
| Empresa | Más de 10 | «Solicitar cotización» (`mailto:hola@lexcorporativo.mx`, correo por defecto de W1) |

Debajo: qué incluye la licencia (versión mayor, 12 meses de actualizaciones, soporte por correo), BYOK como costo del proveedor de IA, precio en MXN con desglose de IVA, CFDI bajo solicitud. Los importes se leen de Stripe en la build (§5); nada se escribe a mano.

**`/descargar`.** Superficie de confianza (§5.5), todo desde `release-manifest.json`: versión y fecha; sistema y arquitectura; requisitos; tamaño; estado de firma (editor y huella); SHA-256 con botón de copiar e instrucción `Get-FileHash -Algorithm SHA256`; botón de descarga (`installer.url`); instalación por usuario sin administrador; primera apertura; desinstalación y ubicación de datos (`%APPDATA%\Lex Corporativo`); soporte (`soporte@lexcorporativo.mx`). Mientras no exista `/licencia`: «¿Perdiste tu clave? Escribe a soporte».

**`/comprar/gracias`** (servidor). Lee la sesión con `session_id`:
- Pagada → «Pago confirmado», clave de licencia con botón de copiar, enlace a `/descargar` y SHA-256 vigente.
- Pendiente (OXXO/SPEI) → «Tu pago está pendiente. Guarda esta página: aquí aparecerá tu licencia cuando se confirme.»
- Inexistente o expirada → mensaje con enlace a `/precios`.

## 5. Pasarela de pagos

### Componentes

| Archivo | Responsabilidad |
| --- | --- |
| `src/lib/commerce-mode.ts` | `getCommerceMode()` (§3). |
| `src/lib/stripe.server.ts` | Crea el cliente `new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2026-08-26.dahlia' })`. Sólo servidor. |
| `src/lib/plans.ts` | Catálogo: id de plan, nombre, rango de estaciones, variable de entorno del precio. Lectura de importes desde Stripe en build (`prices.retrieve` con `expand: ['product']`). Falla la build en modo `live`/`preview` si un precio no existe, no es `one_time`, no está en MXN o su `tax_behavior` no es `inclusive`. |
| `src/lib/license.ts` | `issueLicense(order)` → `LEX1.<base64url(payload)>.<base64url(firma)>` con Ed25519 de `node:crypto`. Payload: `{ v: 1, id, plan, estaciones, mayor, actualizacionesHasta, correoSha256 }`. Determinista: la misma sesión produce la misma clave. |
| `src/lib/fulfillment.ts` | `fulfillOrder(session)`: arma el pedido, emite la licencia y llama a `OrderStore.save` y `Mailer.sendLicense`. Adaptadores iniciales: registro estructurado en logs con id de sesión y huella de la clave (nunca la clave ni el correo en claro). |
| `src/commerce/pages/api/checkout.ts` | `POST`. Valida plan y cantidad contra `plans.ts`; crea la sesión y responde `303` a `session.url`. |
| `src/commerce/pages/api/stripe/webhook.ts` | `POST`. Verifica la firma con `STRIPE_WEBHOOK_SECRET` sobre el cuerpo crudo y despacha eventos. |
| `src/commerce/pages/comprar/gracias.astro` | Página de servidor (§4). |

### Sesión de Checkout

`mode: 'payment'`; `line_items: [{ price, quantity }]`; `customer_creation: 'always'`; `billing_address_collection: 'required'`; `tax_id_collection: { enabled: true }` (RFC); `locale: 'es-419'`; `metadata: { plan, estaciones, versionMayor }`; `success_url: <origen>/comprar/gracias?session_id={CHECKOUT_SESSION_ID}`; `cancel_url: <origen>/precios`; `integration_identifier: 'lexcorp_web_precios_qmtrvbka'`.
No se envía `payment_method_types`: los métodos (tarjeta, OXXO, SPEI) se activan desde el Dashboard. El origen se toma de la petición para que funcione igual en vistas previas.

### Eventos del webhook

| Evento | Acción |
| --- | --- |
| `checkout.session.completed` | Si `payment_status` ≠ `unpaid` → `fulfillOrder`. Si no, registrar pendiente. |
| `checkout.session.async_payment_succeeded` | `fulfillOrder`. |
| `checkout.session.async_payment_failed` | Registrar el fallo. |
| Otro | `200` sin acción. |

Respuestas: firma inválida o ausente → `400`; error interno → `500` (Stripe reintenta; la clave determinista hace los reintentos inocuos); éxito → `200`.

### Variables de entorno (`.env.example`)

| Variable | Uso |
| --- | --- |
| `STRIPE_SECRET_KEY` | Clave **restringida** (`rk_test_…` / `rk_live_…`) con permisos: Checkout Sessions (escritura), Prices y Products (lectura). |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` del endpoint. |
| `STRIPE_PRICE_ESTACION`, `STRIPE_PRICE_EQUIPO` | ID de precio por plan. |
| `LICENSE_SIGNING_KEY` | Clave privada Ed25519 (PKCS#8, base64). La pública se entregará a la app en la Fase 2. |
| `COMMERCE_PREVIEW` | `1` para activar el modo `preview`. |

Ninguna se versiona; viven en las variables de entorno de Vercel.

## 6. Integración del instalador (empaquetado)

`scripts/import-release.mjs --tag v<versión>` (sin dependencias; API pública de GitHub):

1. Lee el release del repositorio de la app y descarga `candidate-manifest.json` (firmado) o `pilot-manifest.json` (piloto).
2. Descarga `legal-runtime/corpus/corpus-manifest.json` en el commit del manifiesto, comprueba que su SHA-256 coincide con `inputs.corpusManifestSha256` y lo escribe en `src/data/corpus-manifest.json`.
3. Escribe `src/data/release-manifest.json` (esquema §7): versión, `sourceSha`, fecha del release, archivo, bytes y SHA-256 del `.exe`, firma, canal (`pilot` o `candidate`; `--channel stable` explícito), cifras del corpus. `installer.url` = URL del asset sólo si está firmado. `signer` y `thumbprint` se toman del manifiesto o de `--signer` / `--thumbprint`. Requisitos, fecha de corte, notas y `sitePhase` se conservan del manifiesto actual salvo opción explícita.
4. Ejecuta `validate-manifests.mjs`; si falla, no deja archivos a medias.

## 7. Pruebas

Se añade **Vitest** (`npm test`):
- `license`: ida y vuelta firma/verificación, determinismo, rechazo de payload alterado.
- `webhook`: firma inválida → 400; `completed` pagado → entrega; `completed` sin pagar → sin entrega; `async_payment_succeeded` → entrega; evento desconocido → 200. Cliente de Stripe simulado; firmas generadas con `stripe.webhooks.generateTestHeaderString`.
- `checkout`: plan o cantidad inválidos → 400; modo `off` → la ruta no existe; parámetros de la sesión correctos.
- `import-release`: mapeo de manifiestos piloto y candidato con fixtures.
- `commerce-mode`: las tres combinaciones y el bloqueo de `preview` en producción.

`npm run check` sigue verde en Fase 0. `verify-links.mjs` lee la salida estática del adaptador (`.vercel/output/static`) cuando exista. CI añade `npm test`.

Prueba manual en modo test antes de abrir: `stripe listen --forward-to localhost:4321/api/stripe/webhook`, pago con tarjeta 4242 y con OXXO de prueba, verificación de la clave en `/comprar/gracias`.

## 8. Fuera de alcance (siguientes pasos)

- `/licencia` (reenvío por correo) y el correo transaccional: requieren elegir base de datos y proveedor de correo.
- `/terminos`, política de reembolso y `/facturacion`: requieren texto aprobado por el responsable.
- Conectar el formulario de lista de espera a un servicio (hoy sólo guarda en el navegador).
- Encabezados de seguridad (HSTS, CSP) y límites de tasa en `/api/checkout`.
- Páginas de producto, soluciones y recursos del mapa §4.

## 9. Pendiente del responsable antes de abrir la Fase 1

- Importes de Estación y Equipo (W3) y creación de los productos en Stripe (primero en test).
- Si 1 a 2 estaciones cabe en el plan Estación (el §5.4 no cubre 2 estaciones).
- Certificado de firma y release firmado de la app (§12).
- Archivar o conservar el catálogo anterior de suscripciones y tokens en la cuenta Lex Corporativo.
