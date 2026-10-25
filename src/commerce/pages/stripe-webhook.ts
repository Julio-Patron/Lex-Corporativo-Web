// POST /api/stripe/webhook: avisos de Stripe. Verifica la firma sobre el cuerpo sin procesar y entrega la compra.
// 400 si la firma no es válida; 500 si la entrega falla, para que Stripe reintente (la entrega es idempotente).
import type { APIRoute } from 'astro';
import { fulfillOrder, handleStripeEvent } from '../fulfillment';
import { fulfillmentDeps, logCommerce, siteOrigin, stripeConfig, webhookSecret } from '../server';

export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature') ?? '';

  let event;
  try {
    event = await stripeConfig().stripe.webhooks.constructEventAsync(body, signature, webhookSecret());
  } catch (error) {
    logCommerce('webhook rechazado', { error: error instanceof Error ? error.message : String(error) });
    return new Response('Firma no válida.', { status: 400 });
  }

  try {
    await handleStripeEvent(event, {
      fulfill: (sessionId) => fulfillOrder(sessionId, fulfillmentDeps(siteOrigin(url))),
      log: logCommerce,
    });
  } catch (error) {
    logCommerce('entrega fallida', { evento: event.id, error: error instanceof Error ? error.message : String(error) });
    return new Response('No se pudo entregar la compra.', { status: 500 });
  }
  return new Response(null, { status: 200 });
};
