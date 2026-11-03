import crypto from 'node:crypto';
import type Stripe from 'stripe';
import { describe, expect, it, vi } from 'vitest';
import { fulfillOrder, handleStripeEvent, viewOrder, type FulfillmentDeps } from './fulfillment';

const { privateKey } = crypto.generateKeyPairSync('ed25519');

function deps(session: Partial<Stripe.Checkout.Session>) {
  const stripe = {
    checkout: {
      sessions: {
        retrieve: vi.fn().mockResolvedValue({
          id: 'cs_test_123',
          created: 1_761_416_000,
          status: 'complete',
          payment_status: 'paid',
          custom_fields: [{ key: 'titular', text: { value: 'Despacho Pérez, S.C.' } }],
          customer_details: { email: 'contacto@ejemplo.mx', name: 'Ana Pérez' },
          line_items: { data: [{ quantity: 2 }] },
          payment_intent: { id: 'pi_123', metadata: {} },
          ...session,
        }),
      },
    },
    paymentIntents: { update: vi.fn().mockResolvedValue({}) },
  };
  const value: FulfillmentDeps = {
    stripe: stripe as unknown as Stripe,
    signingKey: privateKey,
    sendEmail: vi.fn().mockResolvedValue(undefined),
    downloadUrl: 'https://lexcorporativo.com.mx/descargar',
    supportEmail: 'admin@lexcorporativo.com.mx',
  };
  return { value, stripe };
}

const event = (type: string, object: Record<string, unknown>) => ({ type, data: { object } }) as unknown as Stripe.Event;

describe('webhook de Stripe', () => {
  it('entrega las compras pagadas al completarse y al confirmarse un pago diferido', async () => {
    const fulfill = vi.fn().mockResolvedValue(undefined);
    await handleStripeEvent(event('checkout.session.completed', { id: 'cs_1', payment_status: 'paid' }), { fulfill });
    await handleStripeEvent(event('checkout.session.async_payment_succeeded', { id: 'cs_2', payment_status: 'paid' }), { fulfill });
    expect(fulfill.mock.calls).toEqual([['cs_1'], ['cs_2']]);
  });

  it('no entrega pagos pendientes o fallidos y registra reembolsos y disputas para auditoría', async () => {
    const fulfill = vi.fn();
    const log = vi.fn();
    await handleStripeEvent(event('checkout.session.completed', { id: 'cs_1', payment_status: 'unpaid' }), { fulfill, log });
    await handleStripeEvent(event('checkout.session.async_payment_failed', { id: 'cs_2', payment_status: 'unpaid' }), { fulfill, log });
    await handleStripeEvent(event('charge.refunded', { id: 'ch_1', payment_intent: 'pi_1', refunded: true }), { fulfill, log });
    await handleStripeEvent(event('charge.dispute.created', { id: 'dp_1', charge: 'ch_1', status: 'needs_response' }), { fulfill, log });
    expect(fulfill).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith('reembolso registrado', { charge: 'ch_1', paymentIntent: 'pi_1', refunded: true });
    expect(log).toHaveBeenCalledWith('disputa registrada', {
      tipo: 'charge.dispute.created',
      dispute: 'dp_1',
      charge: 'ch_1',
      status: 'needs_response',
    });
  });

  it('propaga el error de la entrega para que Stripe reintente', async () => {
    const fulfill = vi.fn().mockRejectedValue(new Error('Servidor de correo caído'));
    await expect(handleStripeEvent(event('checkout.session.completed', { id: 'cs_1', payment_status: 'paid' }), { fulfill })).rejects.toThrow();
  });
});

describe('entrega', () => {
  it('envía las claves una vez y las registra en el pago', async () => {
    const { value, stripe } = deps({});
    const result = await fulfillOrder('cs_test_123', value);
    expect(result.status).toBe('fulfilled');
    if (result.status !== 'fulfilled') return;
    expect(result.licenses).toHaveLength(2);
    expect(value.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'contacto@ejemplo.mx', holder: 'Despacho Pérez, S.C.', licenses: result.licenses })
    );
    expect(stripe.paymentIntents.update).toHaveBeenCalledWith('pi_123', {
      metadata: { licencias: result.licenses.map((license) => license.claims.id).join(','), licencia_enviada: 'si' },
    });
  });

  it('no repite el correo si ya se envió', async () => {
    const { value, stripe } = deps({ payment_intent: { id: 'pi_123', metadata: { licencia_enviada: 'si' } } as unknown as Stripe.PaymentIntent });
    const result = await fulfillOrder('cs_test_123', value);
    expect(result).toMatchObject({ status: 'fulfilled', emailSent: true });
    expect(value.sendEmail).not.toHaveBeenCalled();
    expect(stripe.paymentIntents.update).not.toHaveBeenCalled();
  });

  it('espera los pagos diferidos sin emitir claves', async () => {
    const { value } = deps({ payment_status: 'unpaid' });
    await expect(fulfillOrder('cs_test_123', value)).resolves.toMatchObject({ status: 'pending' });
    expect(value.sendEmail).not.toHaveBeenCalled();
  });

  it('si falla el correo no marca la compra como enviada', async () => {
    const { value, stripe } = deps({});
    vi.mocked(value.sendEmail).mockRejectedValue(new Error('Servidor de correo caído'));
    await expect(fulfillOrder('cs_test_123', value)).rejects.toThrow();
    expect(stripe.paymentIntents.update).not.toHaveBeenCalled();
  });

  it('si el correo salió pero no se pudo marcar el pago, no falla: un reintento de Stripe duplicaría el correo', async () => {
    const { value, stripe } = deps({});
    const log = vi.fn();
    value.log = log;
    stripe.paymentIntents.update.mockRejectedValue(new Error('Stripe caído'));
    await expect(fulfillOrder('cs_test_123', value)).resolves.toMatchObject({ status: 'fulfilled' });
    expect(value.sendEmail).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('correo enviado sin marcar el pago', expect.objectContaining({ session: 'cs_test_123' }));
  });

  it('sin PaymentIntent (compra sin cobro) entrega sin fallar', async () => {
    const { value, stripe } = deps({ payment_intent: null, payment_status: 'no_payment_required' });
    await expect(fulfillOrder('cs_test_123', value)).resolves.toMatchObject({ status: 'fulfilled' });
    expect(value.sendEmail).toHaveBeenCalledTimes(1);
    expect(stripe.paymentIntents.update).not.toHaveBeenCalled();
  });
});

describe('consulta de la compra para la página de confirmación', () => {
  it('devuelve las mismas claves que la entrega, sin enviar correo ni modificar el pago', async () => {
    const { value, stripe } = deps({});
    const shown = await viewOrder('cs_test_123', { stripe: value.stripe, signingKey: value.signingKey });
    expect(value.sendEmail).not.toHaveBeenCalled();
    expect(stripe.paymentIntents.update).not.toHaveBeenCalled();

    const delivered = await fulfillOrder('cs_test_123', value);
    if (shown.status !== 'paid' || delivered.status !== 'fulfilled') throw new Error('Se esperaba una compra pagada.');
    expect(shown.licenses).toHaveLength(2);
    expect(shown.licenses.map((license) => license.key)).toEqual(delivered.licenses.map((license) => license.key));
  });

  it('un pago pendiente no emite claves', async () => {
    const { value } = deps({ payment_status: 'unpaid' });
    const result = await viewOrder('cs_test_123', { stripe: value.stripe, signingKey: value.signingKey });
    expect(result.status).toBe('pending');
    expect(result).not.toHaveProperty('licenses');
  });
});
