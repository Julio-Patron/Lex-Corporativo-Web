// El webhook con la firma real de Stripe y un Stripe de prueba que recuerda la marca de envío, como el real.
import crypto from 'node:crypto';
import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'whsec_prueba';
const { privateKey } = crypto.generateKeyPairSync('ed25519');
const sendEmail = vi.fn();
const paymentIntent = { id: 'pi_123', metadata: {} as Record<string, string> };
const fakeStripe = {
  checkout: {
    sessions: {
      retrieve: vi.fn(async () => ({
        id: 'cs_test_123',
        created: 1_761_416_000,
        status: 'complete',
        payment_status: 'paid',
        custom_fields: [{ key: 'titular', text: { value: 'Despacho Pérez, S.C.' } }],
        customer_details: { email: 'contacto@ejemplo.mx', name: 'Ana Pérez' },
        line_items: { data: [{ quantity: 1 }] },
        payment_intent: paymentIntent,
      })),
    },
  },
  paymentIntents: {
    update: vi.fn(async (_id: string, params: { metadata: Record<string, string> }) => {
      paymentIntent.metadata = params.metadata;
      return paymentIntent;
    }),
  },
};
const realStripe = new Stripe('sk_test_prueba');

vi.mock('../server', () => ({
  logCommerce: vi.fn(),
  siteOrigin: (url: URL) => url.origin,
  stripeConfig: () => ({ stripe: realStripe, priceId: 'price_x' }),
  webhookSecret: () => SECRET,
  fulfillmentDeps: () => ({ stripe: fakeStripe, signingKey: privateKey, sendEmail, downloadUrl: 'https://x/descargar', supportEmail: 'admin@x' }),
}));

import { POST } from './stripe-webhook';

const payload = (type = 'checkout.session.completed', id = 'evt_1') =>
  JSON.stringify({ id, object: 'event', type, data: { object: { id: 'cs_test_123', payment_status: 'paid' } } });

function post(body: string, signature: string) {
  const url = new URL('https://lexcorporativo.com.mx/api/stripe/webhook');
  return POST({ url, request: new Request(url, { method: 'POST', body, headers: { 'stripe-signature': signature } }) } as never);
}

const signed = (body: string) => post(body, realStripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET }));

describe('/api/stripe/webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentIntent.metadata = {};
    sendEmail.mockResolvedValue(undefined);
  });

  it('rechaza con 400 una firma inválida y no entrega nada', async () => {
    const res = await post(payload(), 't=1,v1=firma-falsa');
    expect(res.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('rechaza con 400 un cuerpo alterado después de firmar', async () => {
    const header = realStripe.webhooks.generateTestHeaderString({ payload: payload(), secret: SECRET });
    const res = await post(payload('checkout.session.completed', 'evt_otro'), header);
    expect(res.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('entrega una compra pagada con un aviso firmado', async () => {
    const res = await signed(payload());
    expect(res.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(paymentIntent.metadata.licencia_enviada).toBe('si');
  });

  it('el mismo aviso repetido tres veces envía un solo correo', async () => {
    const body = payload();
    for (let i = 0; i < 3; i++) expect((await signed(body)).status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('si falla el correo responde 500 y el reintento de Stripe lo entrega una vez', async () => {
    sendEmail.mockRejectedValueOnce(new Error('Servidor de correo caído'));
    const body = payload();
    expect((await signed(body)).status).toBe(500);
    expect(paymentIntent.metadata.licencia_enviada).toBeUndefined();
    expect((await signed(body)).status).toBe(200);
    expect((await signed(body)).status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(2); // el fallido y el bueno
    expect(paymentIntent.metadata.licencia_enviada).toBe('si');
  });

  it('si el correo salió pero no se pudo marcar el pago responde 200 para que Stripe no lo reenvíe', async () => {
    fakeStripe.paymentIntents.update.mockRejectedValueOnce(new Error('Stripe caído'));
    const res = await signed(payload());
    expect(res.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('ignora con 200 los eventos que no son de entrega', async () => {
    const res = await signed(payload('charge.refunded'));
    expect(res.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
