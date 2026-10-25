// Decide si el sitio vende. Lo usan astro.config.mjs (qué rutas se construyen) y validate-manifests.mjs.
//   off      Fase 0: no existen páginas ni rutas de venta.
//   preview  Vista previa de Vercel con COMMERCE_PREVIEW=1: venta completa con las claves de prueba de Stripe.
//   live     Fase 1: release-manifest.json con sitePhase ≥ 1, que el validador sólo admite con instalador firmado.
export function getCommerceMode({ sitePhase = 0, env = process.env } = {}) {
  if (Number(env.SITE_PHASE ?? sitePhase) >= 1) return 'live';
  if (env.COMMERCE_PREVIEW === '1' && env.VERCEL_ENV !== 'production') return 'preview';
  return 'off';
}
