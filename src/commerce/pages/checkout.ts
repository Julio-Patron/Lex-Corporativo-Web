// POST /api/checkout: crea la sesión de Stripe Checkout y lleva al cliente a pagar.
// Si algo falla, lo lleva a /comprar/no-disponible (nunca texto plano); una visita por GET vuelve a la licencia.
import type { APIRoute } from 'astro';
import { logCommerce, siteOrigin, stripeConfig } from '../server';
import { checkoutSessionParams } from '../stripe';

export const prerender = false;

const redirect = (location: string) => new Response(null, { status: 303, headers: { Location: location } });

export const GET: APIRoute = ({ url }) => redirect(`${siteOrigin(url)}/#licencia`);

export const POST: APIRoute = async ({ url }) => {
  try {
    const { stripe, priceId } = stripeConfig();
    const session = await stripe.checkout.sessions.create(checkoutSessionParams({ origin: siteOrigin(url), priceId }));
    if (!session.url) throw new Error('Stripe no devolvió la dirección de pago.');
    return redirect(session.url);
  } catch (error) {
    logCommerce('no se pudo crear la sesión de pago', { error: error instanceof Error ? error.message : String(error) });
    return redirect(`${siteOrigin(url)}/comprar/no-disponible`);
  }
};
