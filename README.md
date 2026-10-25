# Lex-Corp-Web — Sitio Web Comercial de Lex Corporativo Desktop

Repositorio del sitio web comercial de **Lex Corporativo Desktop**, construido conforme a la especificación del sitio (documento interno, no versionado; el código la cita por sección: §2, §7…).

## Estado actual: Fase 0 (sin venta)

De acuerdo con las secciones **§2**, **§9** y **§12** de la especificación, mientras el instalador comercial se encuentre pendiente de certificado de firma de código (`signed: false`), el sitio opera en **Fase 0: sin venta**:

- **Sin precios ni descarga pública** de binarios sin firma.
- **Datos leídos dinámicamente de manifiestos** (las cifras vigentes viven sólo ahí; no se copian a mano):
  - [`src/data/corpus-manifest.json`](./src/data/corpus-manifest.json): sincronizado con `legal-runtime/corpus/corpus-manifest.json` de `main` en el repositorio de la aplicación (leyes incluidas, artículos y versión del corpus).
  - [`src/data/release-manifest.json`](./src/data/release-manifest.json): contrato de release según **§7** (versión, commit, tamaño, hash y estado de firma del instalador).
- **Activos vectoriales de marca (`public/brand/`)**:
  - `isotipo.svg`, `isotipo-mono-claro.svg`, `isotipo-mono-oscuro.svg`.
  - `lockup-oscuro.svg` y `lockup-claro.svg` con la leyenda corregida **“Sistema de Inteligencia Jurídica”** (con acento en *Jurídica*).
  - `og-image.svg` / `og-image.png` y `public/favicon.svg`.
- **Tipografías autoalojadas con licencia OFL (`public/fonts/`)**:
  - **Petrona Variable** (editorial) y **Manrope Variable** (operativa) servidas localmente en `WOFF2` con `font-display: swap`, sin depender de Google Fonts en tiempo de ejecución.
- **Capturas reales de la ventana de la app (`public/captures/`)**:
  - Proporción 1400:824, en `AVIF` y `WebP` a 1400 y 1900 px y `PNG` a 1400 px (`leyes`, `auditar`, `modelo-contrato`, `portafolio`, `inteligencia-artificial`).

## Venta de licencias (Stripe)

La descarga es pública (prueba de 3 días); lo que se cobra es la clave de licencia perpetua, una por computadora. El código de la venta vive en [`src/commerce/`](./src/commerce/) y se activa según el modo ([`src/lib/commerce-mode.mjs`](./src/lib/commerce-mode.mjs)):

| Modo | Cuándo | Qué publica |
| --- | --- | --- |
| `off` | Fase 0 (por omisión) | Sitio estático sin precio ni descarga |
| `preview` | `COMMERCE_PREVIEW=1` fuera de producción | Venta completa con llaves de prueba de Stripe |
| `live` | `sitePhase` 1 en `release-manifest.json` (exige instalador firmado) | Venta en producción |

Con la venta activa se agregan, mediante el adaptador de Vercel:

- **`/descargar`** (estática): instalador, huella SHA-256 y activación.
- **`/api/checkout`**: crea la sesión de Stripe Checkout (pago único en MXN, 1 a 10 computadoras, titular y RFC).
- **`/api/stripe/webhook`**: verifica la firma y entrega las claves en `checkout.session.completed` y `checkout.session.async_payment_succeeded`.
- **`/comprar/gracias`**: muestra las claves al volver del pago.

La entrega es idempotente: las claves se derivan de la sesión (la misma compra produce siempre las mismas), el correo sale una sola vez (llave de idempotencia de Resend y marca `licencia_enviada` en el PaymentIntent) y los registros sólo contienen folios. Las variables necesarias están en [`.env.example`](./.env.example); sus valores van únicamente en Vercel como variables *Sensitive*.

## Comandos

```bash
# Validar manifiestos (§7) y cumplimiento de textos/ausencia de binarios (§5.3, §6)
npm run validate:manifests
npm run validate:copy

# Pruebas de licencias, Stripe, entrega y correo
npm test

# Servidor local de desarrollo
npm run dev

# Verificación completa: manifiestos, textos, pruebas, build de producción y enlaces de dist/
npm run check
```
