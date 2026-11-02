import type { IncomingMessage } from 'node:http';
import { NodeApp } from 'astro/app/node';
import { describe, expect, it, vi } from 'vitest';
import astroConfig from '../../../astro.config.mjs';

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

function forwardedOrigin(host: string, proto = 'https'): string {
  const fakeReq = {
    url: '/api/checkout',
    method: 'POST',
    headers: {
      host,
      'x-forwarded-host': host,
      'x-forwarded-proto': proto,
      origin: `${proto}://${host}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    socket: {},
  } as unknown as IncomingMessage;
  const webReq = NodeApp.createRequest(fakeReq, { allowedDomains: astroConfig.security?.allowedDomains ?? [] });
  return new URL(webReq.url).origin;
}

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

  it('reconoce los dominios permitidos detrás del proxy de Vercel para la protección CSRF', () => {
    expect(forwardedOrigin('lexcorporativo.com.mx')).toBe('https://lexcorporativo.com.mx');
    expect(forwardedOrigin('www.lexcorporativo.com.mx')).toBe('https://www.lexcorporativo.com.mx');
    expect(forwardedOrigin('lex-corporativo-web-preview.vercel.app')).toBe(
      'https://lex-corporativo-web-preview.vercel.app',
    );
    expect(forwardedOrigin('sitio-externo.ejemplo')).toBe('https://localhost');
  });
});
