import { defineConfig, envField } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import vercel from '@astrojs/vercel';
import { loadEnv } from 'vite';
import releaseManifest from './src/data/release-manifest.json' with { type: 'json' };
import { getCommerceMode } from './src/lib/commerce-mode.mjs';

// Variables de .env (desarrollo local) más las del entorno (Vercel).
const env = { ...loadEnv(process.argv.includes('dev') ? 'development' : 'production', process.cwd(), ''), ...process.env };
const commerceMode = getCommerceMode({ sitePhase: releaseManifest.sitePhase, env });

// Páginas y rutas de la venta: sólo existen cuando el modo no es `off`, así la build de Fase 0 no las publica.
const comercio = {
  name: 'lex-comercio',
  hooks: {
    'astro:config:setup': ({ injectRoute, logger }) => {
      logger.info(`Modo de venta: ${commerceMode}`);
      if (commerceMode === 'off') return;
      injectRoute({ pattern: '/descargar', entrypoint: './src/commerce/pages/descargar.astro' });
      injectRoute({ pattern: '/comprar/gracias', entrypoint: './src/commerce/pages/gracias.astro' });
      injectRoute({ pattern: '/comprar/no-disponible', entrypoint: './src/commerce/pages/no-disponible.astro' });
      injectRoute({ pattern: '/api/checkout', entrypoint: './src/commerce/pages/checkout.ts' });
      injectRoute({ pattern: '/api/stripe/webhook', entrypoint: './src/commerce/pages/stripe-webhook.ts' });
    },
  },
};

const secret = () => envField.string({ context: 'server', access: 'secret', optional: true });

export default defineConfig({
  site: 'https://lexcorporativo.com.mx',
  // Todo se prerenderiza; con la venta activa, el pago, el webhook y la confirmación corren en Vercel.
  output: 'static',
  adapter: commerceMode === 'off' ? undefined : vercel(),
  security: {
    // Necesario para que NodeApp en Vercel acepte x-forwarded-host al verificar el origen de POST /api/checkout.
    allowedDomains: [
      { hostname: 'lexcorporativo.com.mx', protocol: 'https' },
      { hostname: 'www.lexcorporativo.com.mx', protocol: 'https' },
      { hostname: '**.vercel.app', protocol: 'https' },
    ],
  },
  integrations: [
    tailwind({
      applyBaseStyles: false,
    }),
    comercio,
  ],
  env: {
    schema: {
      STRIPE_SECRET_KEY: secret(),
      STRIPE_WEBHOOK_SECRET: secret(),
      STRIPE_PRICE_LICENCIA: secret(),
      LICENSE_SIGNING_KEY: secret(),
      SMTP_HOST: secret(),
      SMTP_PORT: secret(),
      SMTP_USER: secret(),
      SMTP_PASSWORD: secret(),
      LICENSE_EMAIL_FROM: secret(),
    },
  },
  vite: {
    define: { __COMMERCE_MODE__: JSON.stringify(commerceMode) },
    build: {
      assetsInlineLimit: 0,
    },
  },
  compressHTML: true,
  image: {
    service: { entrypoint: 'astro/assets/services/noop' },
  },
  build: {
    inlineStylesheets: 'never',
  },
});
