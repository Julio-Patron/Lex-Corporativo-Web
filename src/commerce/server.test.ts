import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const envState = vi.hoisted(() => ({
  LICENSE_EMAIL_FROM: undefined as string | undefined,
  LICENSE_SIGNING_KEY: undefined as string | undefined,
  SMTP_HOST: undefined as string | undefined,
  SMTP_PASSWORD: undefined as string | undefined,
  SMTP_PORT: undefined as string | undefined,
  SMTP_USER: undefined as string | undefined,
  STRIPE_PRICE_LICENCIA: undefined as string | undefined,
  STRIPE_SECRET_KEY: undefined as string | undefined,
  STRIPE_WEBHOOK_SECRET: undefined as string | undefined,
}));

const createTransportMock = vi.hoisted(() => vi.fn().mockReturnValue({ sendMail: vi.fn().mockResolvedValue({}) }));
const commerceModeState = vi.hoisted(() => ({ mode: 'live' as 'off' | 'test' | 'live' }));

vi.mock('astro:env/server', () => ({
  get LICENSE_EMAIL_FROM() {
    return envState.LICENSE_EMAIL_FROM;
  },
  get LICENSE_SIGNING_KEY() {
    return envState.LICENSE_SIGNING_KEY;
  },
  get SMTP_HOST() {
    return envState.SMTP_HOST;
  },
  get SMTP_PASSWORD() {
    return envState.SMTP_PASSWORD;
  },
  get SMTP_PORT() {
    return envState.SMTP_PORT;
  },
  get SMTP_USER() {
    return envState.SMTP_USER;
  },
  get STRIPE_PRICE_LICENCIA() {
    return envState.STRIPE_PRICE_LICENCIA;
  },
  get STRIPE_SECRET_KEY() {
    return envState.STRIPE_SECRET_KEY;
  },
  get STRIPE_WEBHOOK_SECRET() {
    return envState.STRIPE_WEBHOOK_SECRET;
  },
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport: createTransportMock,
  },
}));

vi.mock('../lib/commerce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/commerce')>();
  return {
    ...actual,
    get commerceMode() {
      return commerceModeState.mode;
    },
  };
});

import {
  fulfillmentDeps,
  mailTransport,
  orderViewDeps,
  siteOrigin,
  SMTP_CONNECTION_TIMEOUT_MS,
  SMTP_GREETING_TIMEOUT_MS,
  SMTP_HELO_NAME,
  SMTP_SOCKET_TIMEOUT_MS,
  stripeConfig,
  stripeConfigForBuild,
  webhookSecret,
} from './server';

describe('server (configuración de venta, SMTP y llaves)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    commerceModeState.mode = 'live';
    for (const key of Object.keys(envState) as Array<keyof typeof envState>) {
      envState[key] = undefined;
    }
    delete process.env.VERCEL_ENV;
  });

  it('configura timeouts acotados, TLS implícito en 465 y STARTTLS obligatorio fuera de 465', () => {
    envState.SMTP_USER = 'admin@lexcorporativo.com.mx';
    envState.SMTP_PASSWORD = 'clave-prueba-no-real';

    mailTransport();
    expect(createTransportMock).toHaveBeenLastCalledWith({
      host: 'smtpout.secureserver.net',
      port: 465,
      secure: true,
      requireTLS: false,
      name: SMTP_HELO_NAME,
      connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
      socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
      auth: { user: 'admin@lexcorporativo.com.mx', pass: 'clave-prueba-no-real' },
    });

    envState.SMTP_HOST = 'smtp.ejemplo.mx';
    envState.SMTP_PORT = '587';
    mailTransport();
    expect(createTransportMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        host: 'smtp.ejemplo.mx',
        port: 587,
        secure: false,
        requireTLS: true,
        name: SMTP_HELO_NAME,
      })
    );
  });

  it('rechaza configuración SMTP incompleta o puerto fuera de rango', () => {
    expect(() => mailTransport()).toThrow(/SMTP_USER, SMTP_PASSWORD/);
    envState.SMTP_USER = 'admin@lexcorporativo.com.mx';
    envState.SMTP_PASSWORD = 'clave-prueba-no-real';
    envState.SMTP_PORT = '99999';
    expect(() => mailTransport()).toThrow(/Puerto SMTP inválido/);
  });

  it('selecciona el origen canónico en live y el de la petición en modo test', () => {
    const previewUrl = new URL('https://vista-previa.vercel.app/api/checkout');
    expect(siteOrigin(previewUrl)).toBe('https://lexcorporativo.com.mx');
    commerceModeState.mode = 'test';
    expect(siteOrigin(previewUrl)).toBe('https://vista-previa.vercel.app');
  });

  it('valida secretos de Stripe y la correspondencia de LICENSE_SIGNING_KEY según el modo', () => {
    expect(() => stripeConfig()).toThrow(/STRIPE_SECRET_KEY, STRIPE_PRICE_LICENCIA/);
    expect(() => webhookSecret()).toThrow(/STRIPE_WEBHOOK_SECRET/);
    expect(stripeConfigForBuild()).toBeNull();

    envState.STRIPE_SECRET_KEY = 'sk_test_123';
    envState.STRIPE_PRICE_LICENCIA = 'price_123';
    envState.STRIPE_WEBHOOK_SECRET = 'whsec_123';
    expect(webhookSecret()).toBe('whsec_123');
    expect(stripeConfigForBuild()?.priceId).toBe('price_123');

    const { privateKey } = crypto.generateKeyPairSync('ed25519');
    envState.LICENSE_SIGNING_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

    commerceModeState.mode = 'live';
    expect(() => orderViewDeps()).toThrow(/no corresponde a la llave pública/);

    commerceModeState.mode = 'test';
    expect(orderViewDeps().signingKey).toBeDefined();
    expect(fulfillmentDeps('https://vista-previa.vercel.app').downloadUrl).toBe('https://vista-previa.vercel.app/descargar');
  });
});
