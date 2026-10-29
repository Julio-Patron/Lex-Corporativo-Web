# Lex-Corp-Web — Sitio Web Comercial de Lex Corporativo Desktop

Repositorio del sitio web comercial de **Lex Corporativo Desktop** (`https://lexcorporativo.com.mx`), construido conforme a la especificación del sitio (documento interno, no versionado; el código la cita por sección: §2, §7…).

## Estado actual y canal de distribución

- **Canal de distribución para Windows**: **Microsoft Store** (`distribution: "microsoft-store"`, Store ID `9N0W0XBGQ37L`, `https://apps.microsoft.com/detail/9N0W0XBGQ37L`), firmado y actualizado por Microsoft sin alertas de SmartScreen. Mientras concluye la revisión inicial en Partner Center, `release-manifest.json` permanece en **Fase 0 (`sitePhase: 0`)**.
- **Datos leídos dinámicamente de manifiestos** (las cifras vigentes viven sólo ahí; no se copian a mano):
  - [`src/data/corpus-manifest.json`](./src/data/corpus-manifest.json): sincronizado con `legal-runtime/corpus/corpus-manifest.json` de `main` en el repositorio de la aplicación (leyes incluidas, artículos y versión del corpus).
  - [`src/data/release-manifest.json`](./src/data/release-manifest.json): contrato de release según **§7** (canal `microsoft-store` o `direct`, Store ID/URL, versión, commit y estado de firma).
  - [`src/data/legal.json`](./src/data/legal.json): identidad fiscal y domicilio del responsable para el Aviso de privacidad (`/privacidad`), Términos y condiciones (`/terminos`) y Política de reembolsos (`/reembolsos`).
- **Activos vectoriales de marca (`public/brand/`)**:
  - `isotipo.svg`, `isotipo-mono-claro.svg`, `isotipo-mono-oscuro.svg`.
  - `lockup-oscuro.svg` y `lockup-claro.svg` con la leyenda **“Sistema de Inteligencia Jurídica”**.
  - `og-image.svg` / `og-image.png` y `public/favicon.svg`.
- **Tipografías autoalojadas con licencia OFL (`public/fonts/`)**:
  - **Petrona Variable** (editorial) y **Manrope Variable** (operativa) servidas localmente en `WOFF2` con `font-display: swap`, sin depender de Google Fonts en tiempo de ejecución.
- **Capturas reales de la ventana de la app (`public/captures/`)**:
  - Proporción 1400:824, en `AVIF` y `WebP` a 1400 y 1900 px y `PNG` a 1400 px (`leyes`, `auditar`, `modelo-contrato`, `portafolio`, `inteligencia-artificial`).

## Venta de licencias anuales (Stripe + Microsoft Store)

La descarga desde Microsoft Store incluye **7 días de prueba gratuita**; lo que se comercializa en este sitio es la **clave de licencia anual (`LEX1`, 365 días, pago único en MXN con IVA incluido, hasta 2 equipos personales con Windows por licencia, sin cargos automáticos)**. El código de la venta vive en [`src/commerce/`](./src/commerce/) y se activa según el modo ([`src/lib/commerce-mode.mjs`](./src/lib/commerce-mode.mjs)):

| Modo | Cuándo | Qué publica |
| --- | --- | --- |
| `off` | Fase 0 (por omisión mientras está en revisión de tienda) | Sitio estático sin precio ni descarga |
| `preview` | `COMMERCE_PREVIEW=1` fuera de producción | Venta completa con llaves de prueba de Stripe |
| `live` | `sitePhase` 1 en `release-manifest.json` (con Store URL oficial o instalador firmado) | Venta en producción |

Con la venta activa se agregan, mediante el adaptador de Vercel:

- **`/descargar`** (estática): enlace oficial a Microsoft Store (`9N0W0XBGQ37L`), requisitos e instrucciones de activación sin internet.
- **`/api/checkout`**: crea la sesión de Stripe Checkout (pago único anual en MXN, 1 a 10 licencias, titular y RFC para CFDI 4.0).
- **`/api/stripe/webhook`**: verifica la firma y entrega las claves `LEX1` firmadas con `Ed25519` en `checkout.session.completed` y `checkout.session.async_payment_succeeded`.
- **`/comprar/gracias`**: muestra las claves anuales al volver del pago.

La entrega es idempotente: las claves se derivan determinísticamente de la sesión (la misma compra produce siempre las mismas claves con vigencia de 365 días), el correo sale una sola vez (llave de idempotencia de Resend y marca `licencia_enviada` en el PaymentIntent) y los registros sólo contienen folios. Las variables necesarias están en [`.env.example`](./.env.example); sus valores van únicamente en Vercel como variables *Sensitive*.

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
