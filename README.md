# Lex-Corp-Web — Sitio Web Comercial de Lex Corporativo Desktop

Repositorio del sitio web comercial de **Lex Corporativo Desktop**, construido conforme a la especificación del sitio (documento interno, no versionado; el código la cita por sección: §2, §7…).

## Estado actual: Fase 0 (Lista de espera)

De acuerdo con las secciones **§2**, **§9** y **§12** de la especificación, mientras el instalador comercial se encuentre pendiente de certificado de firma de código (`signed: false`), el sitio opera en **Fase 0: Lista de espera**:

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

## Comandos

```bash
# Validar manifiestos (§7) y cumplimiento de textos/ausencia de binarios (§5.3, §6)
npm run validate:manifests
npm run validate:copy

# Servidor local de desarrollo
npm run dev

# Verificación completa: manifiestos, textos, build de producción y enlaces de dist/
npm run check
```
