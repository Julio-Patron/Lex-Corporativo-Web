import type Stripe from 'stripe';
import { describe, expect, it, vi } from 'vitest';
import { checkoutSessionParams, getLicenseOffer, isPaid, MAX_LICENSES_PER_ORDER, orderFromSession } from './stripe';

const session = (overrides: Partial<Stripe.Checkout.Session> = {}) =>
  ({
    id: 'cs_test_123',
    created: 1_761_416_000,
    status: 'complete',
    payment_status: 'paid',
    custom_fields: [{ key: 'titular', text: { value: ' Despacho Pérez, S.C. ' } }],
    customer_details: { email: 'contacto@ejemplo.mx', name: 'Ana Pérez', business_name: null },
    line_items: { data: [{ quantity: 3 }] },
    ...overrides,
  }) as unknown as Stripe.Checkout.Session;

describe('sesión de Checkout', () => {
  it('cobra la licencia en pesos sin fijar métodos de pago y pide titular y RFC', () => {
    const params = checkoutSessionParams({ origin: 'https://lexcorporativo.com.mx', priceId: 'price_123' });
    expect(params).not.toHaveProperty('payment_method_types');
    expect(params.mode).toBe('payment');
    expect(params.line_items).toEqual([
      { price: 'price_123', quantity: 1, adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_LICENSES_PER_ORDER } },
    ]);
    expect(params.tax_id_collection).toEqual({ enabled: true });
    expect(params.custom_fields?.[0]).toMatchObject({ key: 'titular', type: 'text', text: { maximum_length: 120 } });
    expect(params.success_url).toBe('https://lexcorporativo.com.mx/comprar/gracias?session_id={CHECKOUT_SESSION_ID}');
    expect(params.cancel_url).toBe('https://lexcorporativo.com.mx/#licencia');
    expect(params.integration_identifier).toMatch(/_[a-z]{8}$/);
  });

  it('arma el pedido con el titular capturado y el número de computadoras', () => {
    expect(orderFromSession(session())).toEqual({
      sessionId: 'cs_test_123',
      createdAt: 1_761_416_000,
      holder: 'Despacho Pérez, S.C.',
      email: 'contacto@ejemplo.mx',
      quantity: 3,
    });
    expect(orderFromSession(session({ custom_fields: [] })).holder).toBe('Ana Pérez');
  });

  it('sólo considera pagadas las sesiones completas con cobro hecho', () => {
    expect(isPaid(session())).toBe(true);
    expect(isPaid(session({ payment_status: 'no_payment_required' }))).toBe(true);
    expect(isPaid(session({ payment_status: 'unpaid' }))).toBe(false);
    expect(isPaid(session({ status: 'open', payment_status: 'unpaid' }))).toBe(false);
  });
});

describe('precio publicado', () => {
  const stripeWith = (price: Partial<Stripe.Price>) =>
    ({ prices: { retrieve: vi.fn().mockResolvedValue({ active: true, type: 'one_time', currency: 'mxn', tax_behavior: 'inclusive', unit_amount: 499000, product: { name: 'Licencia perpetua' }, ...price }) } }) as unknown as Stripe;

  it('devuelve el importe en pesos', async () => {
    await expect(getLicenseOffer(stripeWith({}), 'price_123')).resolves.toEqual({ amount: 4990, productName: 'Licencia perpetua' });
  });

  it('rechaza precios que no son de pago único en pesos con IVA incluido', async () => {
    await expect(getLicenseOffer(stripeWith({ type: 'recurring' }), 'price_123')).rejects.toThrow(/pago único/);
    await expect(getLicenseOffer(stripeWith({ currency: 'usd' }), 'price_123')).rejects.toThrow(/pesos/);
    await expect(getLicenseOffer(stripeWith({ tax_behavior: 'exclusive' }), 'price_123')).rejects.toThrow(/IVA/);
  });
});
