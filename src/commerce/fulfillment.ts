// Entrega de la compra. Sólo el webhook de Stripe envía el correo, y lo hace una vez: la marca licencia_enviada del
// PaymentIntent evita repetirlo en los reintentos y guarda los folios como registro de venta. La página de confirmación
// únicamente consulta: las claves se derivan de la sesión, así que muestra las mismas que llegan por correo.
import type Stripe from 'stripe';
import type crypto from 'node:crypto';
import { issueLicenses, type IssuedLicense } from './license';
import { isPaid, orderFromSession } from './stripe';
import type { LicenseEmail } from './email';

export const EMAIL_SENT_METADATA = 'licencia_enviada';

export interface OrderViewDeps {
  stripe: Stripe;
  signingKey: crypto.KeyObject;
}

export interface FulfillmentDeps extends OrderViewDeps {
  sendEmail: (email: LicenseEmail) => Promise<void>;
  downloadUrl: string;
  supportEmail: string;
  log?: (message: string, data?: Record<string, unknown>) => void;
}

export type FulfillmentResult =
  | { status: 'pending'; session: Stripe.Checkout.Session }
  | { status: 'fulfilled'; session: Stripe.Checkout.Session; licenses: IssuedLicense[]; emailSent: boolean };

export type OrderView =
  | { status: 'pending'; session: Stripe.Checkout.Session }
  | { status: 'paid'; session: Stripe.Checkout.Session; licenses: IssuedLicense[] };

export function retrieveSession(stripe: Stripe, sessionId: string): Promise<Stripe.Checkout.Session> {
  return stripe.checkout.sessions.retrieve(sessionId, { expand: ['line_items', 'payment_intent'] });
}

/** Consulta una compra para mostrarla. No envía correo ni modifica el pago: se puede repetir sin efectos. */
export async function viewOrder(sessionId: string, { stripe, signingKey }: OrderViewDeps): Promise<OrderView> {
  const session = await retrieveSession(stripe, sessionId);
  if (!isPaid(session)) return { status: 'pending', session };
  return { status: 'paid', session, licenses: issueLicenses(orderFromSession(session), signingKey) };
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
    await deps.sendEmail({
      to: order.email,
      holder: licenses[0].claims.holder,
      licenses,
      downloadUrl: deps.downloadUrl,
      supportEmail: deps.supportEmail,
    });
    const folios = licenses.map((license) => license.claims.id);
    // Nunca se registra la clave ni el correo completo.
    log('licencias enviadas', { session: session.id, folios });
    if (paymentIntent) {
      try {
        await deps.stripe.paymentIntents.update(paymentIntent.id, {
          metadata: { licencias: folios.join(','), [EMAIL_SENT_METADATA]: 'si' },
        });
      } catch (error) {
        // El correo ya salió: si esto hiciera fallar el webhook, Stripe reintentaría y lo enviaría otra vez.
        log('correo enviado sin marcar el pago', { session: session.id, folios, error: error instanceof Error ? error.message : String(error) });
      }
    }
  }

  return { status: 'fulfilled', session, licenses, emailSent: alreadySent || Boolean(order.email) };
}

/** Eventos de Checkout y postventa que importan para entrega y trazabilidad; los demás se ignoran con 200. */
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
    case 'charge.refunded': {
      const charge = event.data.object;
      const paymentIntentId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id ?? null;
      log('reembolso registrado', { charge: charge.id, paymentIntent: paymentIntentId, refunded: charge.refunded });
      return;
    }
    case 'charge.dispute.created':
    case 'charge.dispute.closed': {
      const dispute = event.data.object;
      const chargeId = typeof dispute.charge === 'string' ? dispute.charge : dispute.charge?.id ?? null;
      log('disputa registrada', { tipo: event.type, dispute: dispute.id, charge: chargeId, status: dispute.status });
      return;
    }
    default:
      return;
  }
}
