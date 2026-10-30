import type Stripe from 'stripe';
import { describe, expect, it, vi } from 'vitest';
import { buildPriceCheck, checkoutSessionParams, isPaid, MAX_LICENSES_PER_ORDER, orderFromSession, verifyLicensePrice } from './stripe';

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
  it('cobra la licencia anual en pesos sin fijar métodos de pago y pide titular y RFC', () => {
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

  it('arma el pedido con el titular capturado y el número de licencias', () => {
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

describe('verificación del precio publicado', () => {
  const price = (overrides: Partial<Stripe.Price> = {}) =>
    ({ active: true, type: 'one_time', currency: 'mxn', tax_behavior: 'inclusive', unit_amount: 149000, product: { name: 'Licencia anual' }, ...overrides }) as unknown as Stripe.Price;
  const stripeWith = (p: Stripe.Price) => ({ prices: { retrieve: vi.fn().mockResolvedValue(p) } }) as unknown as Stripe;

  it('acepta el precio anual de lanzamiento', async () => {
    await expect(verifyLicensePrice(stripeWith(price()), 'price_1', 1490)).resolves.toBeUndefined();
  });

  it('rechaza un importe distinto al del sitio', async () => {
    await expect(verifyLicensePrice(stripeWith(price({ unit_amount: 139900 })), 'price_1', 1490)).rejects.toThrow(/1,?490/);
  });

  it('rechaza precio inactivo, recurrente, en otra moneda o sin IVA incluido', async () => {
    for (const bad of [{ active: false }, { type: 'recurring' }, { currency: 'usd' }, { tax_behavior: 'exclusive' }] as Partial<Stripe.Price>[]) {
      await expect(verifyLicensePrice(stripeWith(price(bad)), 'price_1', 1490)).rejects.toThrow();
    }
  });
});

describe('llaves de Stripe en la build', () => {
  const keys = { secretKey: 'rk_live_x', priceId: 'price_x' };

  it('con las dos llaves verifica el precio; sin ninguna fuera de producción (CI) lo omite', () => {
    expect(buildPriceCheck({ ...keys, production: false })).toBe('verify');
    expect(buildPriceCheck({ ...keys, production: true })).toBe('verify');
    expect(buildPriceCheck({ secretKey: undefined, priceId: undefined, production: false })).toBe('skip');
  });

  it('falla si sólo hay una llave o si en producción no hay ninguna', () => {
    expect(() => buildPriceCheck({ secretKey: 'rk_live_x', priceId: undefined, production: false })).toThrow(/STRIPE_PRICE_LICENCIA/);
    expect(() => buildPriceCheck({ secretKey: undefined, priceId: 'price_x', production: false })).toThrow(/STRIPE_SECRET_KEY/);
    expect(() => buildPriceCheck({ secretKey: undefined, priceId: undefined, production: true })).toThrow(/producción/);
  });
});
