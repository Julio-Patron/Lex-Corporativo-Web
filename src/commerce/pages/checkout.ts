// POST /api/checkout: crea la sesión de Stripe Checkout y lleva al cliente a pagar.
import type { APIRoute } from 'astro';
import { CONTACT_EMAIL } from '../../lib/contact';
import { logCommerce, siteOrigin, stripeConfig } from '../server';
import { checkoutSessionParams } from '../stripe';

export const prerender = false;

export const POST: APIRoute = async ({ url }) => {
  try {
    const { stripe, priceId } = stripeConfig();
    const session = await stripe.checkout.sessions.create(checkoutSessionParams({ origin: siteOrigin(url), priceId }));
    if (!session.url) throw new Error('Stripe no devolvió la dirección de pago.');
    return new Response(null, { status: 303, headers: { Location: session.url } });
  } catch (error) {
    logCommerce('no se pudo crear la sesión de pago', { error: error instanceof Error ? error.message : String(error) });
    return new Response(`No pudimos abrir el pago. Intenta de nuevo en unos minutos o escríbenos a ${CONTACT_EMAIL}.`, {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
};
