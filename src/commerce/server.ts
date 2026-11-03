// Configuración de la venta en el servidor: lee los secretos (astro:env, nunca se incrustan en el código
// publicado) y arma Stripe, la llave de licencias y el correo (SMTP del buzón del dominio).
import {
  LICENSE_EMAIL_FROM,
  LICENSE_SIGNING_KEY,
  SMTP_HOST,
  SMTP_PASSWORD,
  SMTP_PORT,
  SMTP_USER,
  STRIPE_PRICE_LICENCIA,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
} from 'astro:env/server';
import nodemailer from 'nodemailer';
import { commerceMode } from '../lib/commerce';
import { CONTACT_EMAIL } from '../lib/contact';
import { licenseEmailFrom, sendLicenseEmail } from './email';
import type { FulfillmentDeps, OrderViewDeps } from './fulfillment';
import { matchesAppPublicKey, readSigningKey } from './license';
import { buildPriceCheck, createStripe } from './stripe';

export const SMTP_CONNECTION_TIMEOUT_MS = 10_000;
export const SMTP_GREETING_TIMEOUT_MS = 10_000;
export const SMTP_SOCKET_TIMEOUT_MS = 20_000;
export const SMTP_HELO_NAME = 'lexcorporativo.com.mx';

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

/**
 * Llaves para verificar el precio al compilar: null sólo cuando no hay ninguna fuera de producción (CI). Una sola
 * llave, o ninguna en Vercel Producción, detiene la build (buildPriceCheck).
 */
export function stripeConfigForBuild(): ReturnType<typeof stripeConfig> | null {
  const production = process.env.VERCEL_ENV === 'production';
  return buildPriceCheck({ secretKey: STRIPE_SECRET_KEY, priceId: STRIPE_PRICE_LICENCIA, production }) === 'verify'
    ? stripeConfig()
    : null;
}

export function webhookSecret(): string {
  return required({ STRIPE_WEBHOOK_SECRET }).STRIPE_WEBHOOK_SECRET;
}

/** Transporte SMTP del correo profesional del dominio (GoDaddy: smtpout.secureserver.net, 465 con TLS). */
export function mailTransport() {
  const env = required({ SMTP_USER, SMTP_PASSWORD });
  const port = Number(SMTP_PORT ?? 465);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Puerto SMTP inválido: ${String(SMTP_PORT)}.`);
  }
  const implicitTls = port === 465;
  return nodemailer.createTransport({
    host: SMTP_HOST ?? 'smtpout.secureserver.net',
    port,
    secure: implicitTls,
    requireTLS: !implicitTls,
    name: SMTP_HELO_NAME,
    connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
    greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
    socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
  });
}

/** Lo necesario para consultar una compra y mostrar sus claves: no depende del correo. */
export function orderViewDeps(): OrderViewDeps {
  const env = required({ STRIPE_SECRET_KEY, LICENSE_SIGNING_KEY });
  const signingKey = readSigningKey(env.LICENSE_SIGNING_KEY);
  // En producción sólo se emiten claves que la app instalada acepta.
  if (commerceMode === 'live' && !matchesAppPublicKey(signingKey)) {
    throw new Error('LICENSE_SIGNING_KEY no corresponde a la llave pública de la app.');
  }
  return { stripe: createStripe(env.STRIPE_SECRET_KEY), signingKey };
}

export function fulfillmentDeps(origin: string): FulfillmentDeps {
  return {
    ...orderViewDeps(),
    // Sin SMTP, mailTransport lanza al enviar: el webhook responde 500 y Stripe reintenta.
    // El candado contra duplicados es la marca licencia_enviada del PaymentIntent (ver fulfillment.ts).
    sendEmail: (email) => sendLicenseEmail(email, { transport: mailTransport(), from: licenseEmailFrom(LICENSE_EMAIL_FROM) }),
    downloadUrl: `${origin}/descargar`,
    supportEmail: CONTACT_EMAIL,
    log: logCommerce,
  };
}
