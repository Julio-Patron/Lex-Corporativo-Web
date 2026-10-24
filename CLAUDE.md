# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Static Astro 5 + Tailwind 3 marketing site for **Lex Corporativo Desktop** (a Windows legal workstation app that lives in a separate repo). `ESPECIFICACION-SITIO-WEB.md` is the governing spec; code comments cite it by section (`§2`, `§7`, …), so read the relevant section before changing content or behavior. All user-facing copy and code comments are in Spanish (`es-MX`).

The site is currently in **Phase 0 (waitlist)**: one landing page (`/`) plus `/privacidad`. No prices, no public download, no backend. The waitlist form (`src/components/WaitlistForm.astro`) only validates client-side and writes to `localStorage`. Nothing is submitted anywhere yet.

## Commands

```bash
npm run dev                  # astro dev server
npm run build                # prebuild hook runs both validators first, then astro build
npm run check                # full CI-equivalent: manifests → copy → astro build → links
npm run validate:manifests   # §7 manifest contract checks
npm run validate:copy        # forbidden-claims + no-binaries scan
npm run validate:links       # checks dist/ — requires a prior build
```

There is no test runner or linter. The three `scripts/*.mjs` validators are the test suite, and CI (`.github/workflows/ci.yml`, Node 24) runs them in the same order as `npm run check`. To check Phase 1 gating locally, override the phase: `SITE_PHASE=1 npm run validate:manifests` (PowerShell: `$env:SITE_PHASE=1; npm run validate:manifests`).

## Architecture: manifests drive the content

`src/data/release-manifest.json` and `src/data/corpus-manifest.json` are contracts produced by the **app's** release pipeline. They are not authored here. `src/lib/manifests.ts` types them and exposes `releaseManifest`, `corpusManifest`, `formatCount` (es-MX), `formatMegabytes`, and `getLawsByArea()`. The spec forbids hardcoding product numbers (law count, provision count, version, installer size, hash, requirements). Render them from these exports, as `BaseLayout.astro` and `index.astro` already do.

`scripts/validate-manifests.mjs` enforces:
- `release.corpus.{laws,provisions,version}` match `corpus.summary` / `corpusVersion`, and per-law `structure.entries` sum to `corpusEntries`. If you update one manifest, update the other consistently.
- Both `sha256` fields are 64-hex.
- Phase ≥ 1 or `channel: "stable"` requires `installer.signed: true` plus `signer`, `thumbprint`, and `url`.
- Phase 0 with an unsigned installer requires `installer.url: null`. Never expose an unsigned binary.

`src/lib/legal-areas.ts` is a **mirror** of files in the desktop app repo (legal areas, colors, BYOK default models). Don't diverge from the app's codes or colors. Change them only to re-sync.

## Copy compliance

`scripts/verify-copy-compliance.mjs` fails the build if any `.astro/.ts/.tsx/.js/.md` file under `src/` contains a forbidden claim from spec §5.3/§6, for example "100 % privado", "tus datos nunca salen de tu equipo", "funciona completamente offline", "IA mágica", "sin errores", "reemplaza al abogado", or "resultado garantizado". It also fails if any `.exe/.msi/.dmg/.appimage` exists anywhere in the repo. Binaries are never committed here; they are served from external artifact storage. When writing copy, describe limits honestly (BYOK sends text to the chosen AI provider; offline holds only without AI) and don't call output a "dictamen".

## Conventions

- **Design tokens**: use the Tailwind theme names in `tailwind.config.mjs` (`tinta`, `oro`, `oro-oscuro`, `papel`, `operativo`, `secundario`, `materia-*`; fonts `font-editorial` = Petrona, `font-sans` = Manrope) rather than raw hex. Gold is an accent, never a dominant background.
- **Type scale and layout**: use the custom sizes `text-nota` (13px minimum) / `apoyo` / `cuerpo` / `entrada` / `titulo-3` / `titulo-2` / `titulo-1` and the `.contenedor` wrapper from `global.css`. Home sections follow one pattern: heading in the left 4 columns, content in the right 8. The exception is «Cómo funciona», a tour of one screen per step (`.pantalla`, `.pantalla-reticula`, `.pantalla-captura` in `global.css`). From 1024 px each step fills the viewport height below the header, the text aligns with `.contenedor`, and the app window extends to the right gutter. Scroll snaps with `proximity` only from 1024×600 and without reduced motion. Below 1024 px the steps stack.
- **Owner's design direction**: sober, the official logo as the hero (no slogan headlines), short copy in everyday language anyone can follow, and all technical data in the single "Ficha técnica" section (IT detail collapsed inside it), never scattered across the page.
- **Plain language** (spec §6 Voz): no marketing phrases ("estación bajo tu control") and no developer or insider terms in visible copy. Say "leyes" or "normas" (not corpus/ordenamientos), "artículos y reglas" (not disposiciones), "tu cuenta de inteligencia artificial" (not BYOK/clave de IA), "protegido con tu usuario de Windows" (not DPAPI), "registro de actividad" (not bitácora/trazabilidad). Technical names appear only, explained, in the collapsed "Información para el área de sistemas".
- **Base styles**: the Tailwind integration runs with `applyBaseStyles: false`. `src/styles/global.css` holds the `@tailwind` directives, `@font-face` rules, focus-visible ring, and reduced-motion handling. `BaseLayout.astro` imports it.
- **Fonts** are self-hosted WOFF2 files in `public/fonts/`, referenced directly by `global.css` and preloaded in `BaseLayout`. No font package is installed; to update a font, replace the WOFF2 files and their OFL license.
- **Icons**: `src/components/Icon.astro` inlines Lucide paths behind a `name` union type. To add an icon, extend `IconName` and add its paths. Don't add an icon package or emojis.
- **Brand**: `BrandMark.astro` and `public/brand/*.svg` are the official vector assets. Never rebuild the logo in CSS.
- **Product screenshots** are real captures of the app window (title bar included), cropped to a 1400:824 ratio. Each lives in `public/captures/` as `{name}-1400x824.{avif,webp,png}` plus `{name}-1900x1118.{avif,webp}`, and renders through `src/components/ProductCapture.astro` with `base="/captures/{name}"` and a `sizes` that matches its displayed width.
- **Phase 1 (sales) work**: the design for the final-version pages and the Stripe gateway is `docs/superpowers/specs/2026-10-19-version-final-y-pasarela-stripe-design.md` (draft, pending owner review). The Stripe account is "Lex Corporativo". Its existing subscription and token products belong to an earlier model and must not be reused or modified.
- **New pages**: `src/pages/sitemap.xml.ts` has a hardcoded page list, so add new routes there. In-site nav currently uses `/#anchor` links into `index.astro`. `verify-links.mjs` fails on broken local hrefs, `src`/`srcset` values, or anchor IDs in the built HTML.
- **Commits** follow Conventional Commits with a scope, e.g. `feat(web): …`.
