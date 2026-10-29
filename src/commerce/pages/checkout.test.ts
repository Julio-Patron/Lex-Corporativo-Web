import { describe, expect, it, vi } from 'vitest';

vi.mock('../server', () => ({
  logCommerce: vi.fn(),
  siteOrigin: (url: URL) => url.origin,
  stripeConfig: () => {
    throw new Error('Faltan variables');
  },
}));

import { GET, POST } from './checkout';

const ctx = (method: string) =>
  ({
    url: new URL('https://lexcorporativo.com.mx/api/checkout'),
    request: new Request('https://lexcorporativo.com.mx/api/checkout', { method }),
  }) as never;

describe('/api/checkout', () => {
  it('si no puede abrir el pago, lleva a la página de aviso en lugar de texto plano', async () => {
    const res = await POST(ctx('POST'));
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('https://lexcorporativo.com.mx/comprar/no-disponible');
  });

  it('una visita por GET vuelve a la sección de licencia', async () => {
    const res = await GET(ctx('GET'));
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('https://lexcorporativo.com.mx/#licencia');
  });
});
