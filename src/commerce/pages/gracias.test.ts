// Renderiza la página real de confirmación con un Stripe de prueba. Visitarla (GET) nunca debe enviar correo:
// el envío es sólo del webhook. Si volviera a enviar, el comprador recibiría dos correos en cada compra normal.
import crypto from 'node:crypto';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { privateKey } = crypto.generateKeyPairSync('ed25519');
const sendEmail = vi.fn().mockResolvedValue(undefined);
const session = {
  id: 'cs_test_123',
  created: 1_761_416_000,
  status: 'complete',
  payment_status: 'paid',
  custom_fields: [{ key: 'titular', text: { value: 'Despacho Pérez, S.C.' } }],
  customer_details: { email: 'contacto@ejemplo.mx', name: 'Ana Pérez' },
  line_items: { data: [{ quantity: 1 }] },
  payment_intent: { id: 'pi_123', metadata: {} },
};
const stripe = {
  checkout: { sessions: { retrieve: vi.fn() } },
  paymentIntents: { update: vi.fn().mockResolvedValue({}) },
};
// Simula un sitio sin variables SMTP: quien pida las dependencias de envío recibe el mismo error que en producción.
const smtpFalta = { value: false };

vi.mock('../server', () => ({
  logCommerce: vi.fn(),
  siteOrigin: (url: URL) => url.origin,
  orderViewDeps: () => ({ stripe, signingKey: privateKey }),
  fulfillmentDeps: () => {
    if (smtpFalta.value) throw new Error('Faltan variables de entorno de la venta: SMTP_USER, SMTP_PASSWORD.');
    return { stripe, signingKey: privateKey, sendEmail, downloadUrl: 'https://x/descargar', supportEmail: 'admin@x', log: vi.fn() };
  },
}));

// @ts-expect-error tsc no resuelve archivos .astro; aquí los resuelve Vite con la configuración de Astro.
import Gracias from './gracias.astro';

async function visitar(sessionId = 'cs_test_123') {
  const container = await AstroContainer.create();
  return container.renderToResponse(Gracias, {
    request: new Request(`https://lexcorporativo.com.mx/comprar/gracias?session_id=${sessionId}`),
  });
}

describe('/comprar/gracias', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    smtpFalta.value = false;
    stripe.checkout.sessions.retrieve.mockResolvedValue(session);
  });

  it('muestra la clave de una compra pagada sin enviar correo ni modificar el pago', async () => {
    const res = await visitar();
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('LEX1.');
    expect(html).toContain('Despacho Pérez, S.C.');
    expect(sendEmail).not.toHaveBeenCalled();
    expect(stripe.paymentIntents.update).not.toHaveBeenCalled();
  });

  it('un comprador que ya pagó ve su clave aunque el correo no esté configurado', async () => {
    smtpFalta.value = true;
    const res = await visitar();
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('LEX1.');
  });

  it('un pago en proceso no muestra claves', async () => {
    stripe.checkout.sessions.retrieve.mockResolvedValue({ ...session, payment_status: 'unpaid' });
    const res = await visitar();
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('Tu pago está en proceso');
    expect(html).not.toContain('LEX1.');
  });

  it('una sesión inexistente responde 404 sin claves', async () => {
    stripe.checkout.sessions.retrieve.mockRejectedValue(Object.assign(new Error('No such session'), { code: 'resource_missing' }));
    const res = await visitar();
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('LEX1.');
  });

  it('si Stripe no responde pide reintentar con 503', async () => {
    stripe.checkout.sessions.retrieve.mockRejectedValue(new Error('Stripe caído'));
    const res = await visitar();
    expect(res.status).toBe(503);
  });
});
