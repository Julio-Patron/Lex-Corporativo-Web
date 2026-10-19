# Lex-Corp-Web — Sitio Web Comercial de Lex Corporativo Desktop

Repositorio del sitio web comercial de **Lex Corporativo Desktop** construido conforme a [`ESPECIFICACION-SITIO-WEB.md`](./ESPECIFICACION-SITIO-WEB.md).

## Estado actual: Fase 0 (Lista de espera)

De acuerdo con las secciones **§2**, **§9** y **§12** de la especificación, mientras el instalador comercial se encuentre pendiente de certificado de firma de código (`signed: false` en el build de piloto `1.0.0-rc.17`), el sitio opera en **Fase 0: Lista de espera**:

- **Sin precios ni descarga pública** de binarios sin firma.
- **Datos leídos dinámicamente de manifiestos**:
  - [`src/data/corpus-manifest.json`](./src/data/corpus-manifest.json): sincronizado con `legal-runtime/corpus/corpus-manifest.json` de `main` en el repositorio de la aplicación (`16` ordenamientos federales, `7,348` disposiciones, versión `2026.07-phase4-official-federal-core`).
  - [`src/data/release-manifest.json`](./src/data/release-manifest.json): contrato de release según **§7**, con los metadatos verificados de `1.0.0-rc.17` (`commit 6f68681`, `355,007,236` bytes, `signed: false`).
- **Activos vectoriales de marca (`public/brand/`)**:
  - `isotipo.svg`, `isotipo-mono-claro.svg`, `isotipo-mono-oscuro.svg`.
  - `lockup-oscuro.svg` y `lockup-claro.svg` con la leyenda corregida **“Sistema de Inteligencia Jurídica”** (con acento en *Jurídica*).
  - `og-image.svg` / `og-image.png` y `public/favicon.svg`.
- **Tipografías autoalojadas con licencia OFL (`public/fonts/`)**:
  - **Petrona Variable** (editorial) y **Manrope Variable** (operativa) servidas localmente en `WOFF2` con `font-display: swap`, sin depender de Google Fonts en tiempo de ejecución.
- **Capturas reales a `1400 × 900` (`public/captures/`)**:
  - Servidas en formatos `AVIF`, `WebP` y `PNG` (`corpus-normativo`, `auditar-documento`, `redactor-plantillas`, `portafolio`, `datos-privacidad`, `buscador-normativo`).

## Comandos

```bash
# Validar manifiestos (§7) y cumplimiento de textos/ausencia de binarios (§5.3, §6)
npm run validate:manifests
npm run validate:copy

# Servidor local de desarrollo
npm run dev

# Verificación completa y build de producción
npm run check
```
