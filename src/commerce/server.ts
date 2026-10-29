// Configuración de la venta en el servidor: lee los secretos (astro:env, nunca se incrustan en el código
// publicado) y arma Stripe, la llave de licencias y el correo.
import {
  LICENSE_EMAIL_FROM,
  LICENSE_SIGNING_KEY,
  RESEND_API_KEY,
  STRIPE_PRICE_LICENCIA,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
} from 'astro:env/server';
import { commerceMode } from '../lib/commerce';
import { CONTACT_EMAIL } from '../lib/contact';
import { sendLicenseEmail } from './email';
import type { FulfillmentDeps } from './fulfillment';
import { matchesAppPublicKey, readSigningKey } from './license';
import { createStripe } from './stripe';

export function logCommerce(message: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ venta: message, ...data }));
}

function required(values: Record<string, string | undefined>): Record<string, string> {
  const missing = Object.entries(values)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length > 0) throw new Error(`Faltan variables de entorno de la venta: ${missing.join(', ')}.`);
  return values as Record<string, string>;
}

/** Origen para los enlaces: el dominio del sitio en producción y el de la vista previa en pruebas. */
export function siteOrigin(url: URL): string {
  return commerceMode === 'live' ? (import.meta.env.SITE ?? url.origin).replace(/\/$/, '') : url.origin;
}

export function stripeConfig() {
  const env = required({ STRIPE_SECRET_KEY, STRIPE_PRICE_LICENCIA });
  return { stripe: createStripe(env.STRIPE_SECRET_KEY), priceId: env.STRIPE_PRICE_LICENCIA };
}

/** Igual que stripeConfig, pero devuelve null si faltan las llaves (la build de CI compila sin ellas). */
export function stripeConfigIfPresent(): ReturnType<typeof stripeConfig> | null {
  return STRIPE_SECRET_KEY && STRIPE_PRICE_LICENCIA ? stripeConfig() : null;
}

export function webhookSecret(): string {
  return required({ STRIPE_WEBHOOK_SECRET }).STRIPE_WEBHOOK_SECRET;
}

export function fulfillmentDeps(origin: string): FulfillmentDeps {
  const env = required({ STRIPE_SECRET_KEY, LICENSE_SIGNING_KEY, RESEND_API_KEY });
  const signingKey = readSigningKey(env.LICENSE_SIGNING_KEY);
  // En producción sólo se emiten claves que la app instalada acepta.
  if (commerceMode === 'live' && !matchesAppPublicKey(signingKey)) {
    throw new Error('LICENSE_SIGNING_KEY no corresponde a la llave pública de la app.');
  }
  return {
    stripe: createStripe(env.STRIPE_SECRET_KEY),
    signingKey,
    sendEmail: (email, idempotencyKey) =>
      sendLicenseEmail(email, {
        apiKey: env.RESEND_API_KEY,
        from: LICENSE_EMAIL_FROM ?? 'Lex Corporativo <licencias@lexcorporativo.com.mx>',
        idempotencyKey,
      }),
    downloadUrl: `${origin}/descargar`,
    supportEmail: CONTACT_EMAIL,
    log: logCommerce,
  };
}
