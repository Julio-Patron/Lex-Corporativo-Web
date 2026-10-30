// Stripe Checkout para la licencia anual: sesión de pago único por 12 meses, datos de la compra y precio publicado.
// Sólo se usa en el servidor; la clave de Stripe nunca llega al navegador.
import Stripe from 'stripe';
import type { LicenseOrder } from './license';

export const STRIPE_API_VERSION = '2026-09-30.endive';

/** Más licencias se cotizan por correo. */
export const MAX_LICENSES_PER_ORDER = 10;

/** Campo de Checkout con el nombre que aparecerá en la licencia (Configuración › Licencia de la app). */
export const HOLDER_FIELD_KEY = 'titular';

export function createStripe(secretKey: string): Stripe {
  return new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION, appInfo: { name: 'Lex Corporativo Web' } });
}

export function checkoutSessionParams({ origin, priceId }: { origin: string; priceId: string }): Stripe.Checkout.SessionCreateParams {
  return {
    mode: 'payment',
    line_items: [
      { price: priceId, quantity: 1, adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_LICENSES_PER_ORDER } },
    ],
    customer_creation: 'always',
    billing_address_collection: 'required',
    // RFC para la factura (CFDI), que se emite aparte.
    tax_id_collection: { enabled: true },
    custom_fields: [
      {
        key: HOLDER_FIELD_KEY,
        label: { type: 'custom', custom: 'Titular de la licencia (persona o empresa)' },
        type: 'text',
        text: { minimum_length: 2, maximum_length: 120 },
      },
    ],
    payment_intent_data: { description: 'Licencia anual de Lex Corporativo (12 meses)' },
    locale: 'es-419',
    success_url: `${origin}/comprar/gracias?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/#licencia`,
    integration_identifier: 'lexcorp_web_licencia_qmtrvbka',
  };
}

/** Número de licencias de la compra; requiere la sesión con `line_items` expandido. */
export function sessionQuantity(session: Stripe.Checkout.Session): number {
  return (session.line_items?.data ?? []).reduce((total, item) => total + (item.quantity ?? 0), 0);
}

export function orderFromSession(session: Stripe.Checkout.Session): LicenseOrder {
  const holderField = session.custom_fields?.find((field) => field.key === HOLDER_FIELD_KEY)?.text?.value;
  const email = session.customer_details?.email ?? null;
  return {
    sessionId: session.id,
    createdAt: session.created,
    holder: holderField?.trim() || session.customer_details?.business_name || session.customer_details?.name || email || '',
    email,
    quantity: sessionQuantity(session),
  };
}

/** Pagada, o sin cobro pendiente (por ejemplo, con un cupón del 100 %). */
export function isPaid(session: Stripe.Checkout.Session): boolean {
  return session.status === 'complete' && session.payment_status !== 'unpaid';
}

/**
 * Comprueba que el precio de Stripe cobra exactamente lo que publica el sitio (LAUNCH_PRICE_MXN), como pago único
 * en pesos con IVA incluido. Se ejecuta al compilar cuando hay llaves; si algo difiere, la build falla.
 */
export async function verifyLicensePrice(stripe: Stripe, priceId: string, expectedMxn: number): Promise<void> {
  const price = await stripe.prices.retrieve(priceId);
  const expectedCents = Math.round(expectedMxn * 100);
  const problems = [
    !price.active && 'no está activo',
    price.type !== 'one_time' && 'no es de pago único',
    price.currency !== 'mxn' && 'no está en pesos',
    price.tax_behavior !== 'inclusive' && 'no incluye el IVA (tax_behavior: inclusive)',
    price.unit_amount === null && 'no tiene importe fijo',
    price.unit_amount !== null &&
      price.unit_amount !== expectedCents &&
      `cobra ${formatMxn(price.unit_amount / 100)} y el sitio publica ${formatMxn(expectedMxn)}`,
  ].filter(Boolean);
  if (problems.length > 0) throw new Error(`El precio ${priceId} de Stripe ${problems.join(', ')}.`);
}

/**
 * Decide si la build verifica el precio contra Stripe. Con las dos llaves, siempre. Sin ninguna, sólo fuera de
 * producción (CI): en Vercel Producción la venta no puede salir sin llaves. Una sola llave es una configuración rota.
 */
export function buildPriceCheck({
  secretKey,
  priceId,
  production,
}: {
  secretKey: string | undefined;
  priceId: string | undefined;
  production: boolean;
}): 'verify' | 'skip' {
  if (secretKey && priceId) return 'verify';
  if (!secretKey && !priceId) {
    if (production) throw new Error('La build de producción con la venta activa exige STRIPE_SECRET_KEY y STRIPE_PRICE_LICENCIA.');
    return 'skip';
  }
  throw new Error(`Falta ${secretKey ? 'STRIPE_PRICE_LICENCIA' : 'STRIPE_SECRET_KEY'}: la venta necesita las dos llaves de Stripe.`);
}

const formatMxn = (amount: number) => `${new Intl.NumberFormat('en-US').format(amount)} MXN`;
