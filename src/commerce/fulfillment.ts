// Entrega de la compra: emite las claves y las envía por correo una sola vez.
// La llama el webhook de Stripe (camino principal) y también la página de confirmación, por si el aviso
// de Stripe todavía no llega. El PaymentIntent guarda los folios y la marca de envío como registro de venta.
import type Stripe from 'stripe';
import type crypto from 'node:crypto';
import { issueLicenses, type IssuedLicense } from './license';
import { isPaid, orderFromSession } from './stripe';
import type { LicenseEmail } from './email';

export const EMAIL_SENT_METADATA = 'licencia_enviada';

export interface FulfillmentDeps {
  stripe: Stripe;
  signingKey: crypto.KeyObject;
  sendEmail: (email: LicenseEmail, idempotencyKey: string) => Promise<void>;
  downloadUrl: string;
  supportEmail: string;
  log?: (message: string, data?: Record<string, unknown>) => void;
}

export type FulfillmentResult =
  | { status: 'pending'; session: Stripe.Checkout.Session }
  | { status: 'fulfilled'; session: Stripe.Checkout.Session; licenses: IssuedLicense[]; emailSent: boolean };

export function retrieveSession(stripe: Stripe, sessionId: string): Promise<Stripe.Checkout.Session> {
  return stripe.checkout.sessions.retrieve(sessionId, { expand: ['line_items', 'payment_intent'] });
}

export async function fulfillOrder(sessionId: string, deps: FulfillmentDeps): Promise<FulfillmentResult> {
  const log = deps.log ?? (() => undefined);
  const session = await retrieveSession(deps.stripe, sessionId);
  if (!isPaid(session)) {
    log('pago pendiente', { session: session.id, payment_status: session.payment_status });
    return { status: 'pending', session };
  }

  const order = orderFromSession(session);
  const licenses = issueLicenses(order, deps.signingKey);
  const paymentIntent = typeof session.payment_intent === 'object' ? session.payment_intent : null;
  const alreadySent = paymentIntent?.metadata?.[EMAIL_SENT_METADATA] === 'si';

  if (!alreadySent && order.email) {
    await deps.sendEmail(
      { to: order.email, holder: licenses[0].claims.holder, licenses, downloadUrl: deps.downloadUrl, supportEmail: deps.supportEmail },
      `licencia-${session.id}`
    );
    if (paymentIntent) {
      await deps.stripe.paymentIntents.update(paymentIntent.id, {
        metadata: { licencias: licenses.map((license) => license.claims.id).join(','), [EMAIL_SENT_METADATA]: 'si' },
      });
    }
    // Nunca se registra la clave ni el correo completo.
    log('licencias enviadas', { session: session.id, folios: licenses.map((license) => license.claims.id) });
  }

  return { status: 'fulfilled', session, licenses, emailSent: alreadySent || Boolean(order.email) };
}

/** Eventos de Checkout que importan para la entrega; los demás se ignoran con 200. */
export async function handleStripeEvent(
  event: Stripe.Event,
  { fulfill, log = () => undefined }: { fulfill: (sessionId: string) => Promise<unknown>; log?: FulfillmentDeps['log'] }
): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object;
      // Con OXXO o SPEI la sesión se completa sin pagar; la entrega llega con async_payment_succeeded.
      if (session.payment_status === 'unpaid') {
        log('pago pendiente', { session: session.id });
        return;
      }
      await fulfill(session.id);
      return;
    }
    case 'checkout.session.async_payment_failed':
      log('pago fallido', { session: event.data.object.id });
      return;
    default:
      return;
  }
}
