import { describe, expect, it, vi } from 'vitest';
import { licenseEmailContent, licenseEmailFrom, sendLicenseEmail, type LicenseEmail } from './email';
import type { IssuedLicense } from './license';

const license = (id: string): IssuedLicense => ({
  claims: {
    v: 1,
    id,
    holder: 'Pérez & <Asociados>',
    plan: 'Anual',
    issuedAt: '2026-10-25T00:00:00.000Z',
    expiresAt: '2027-10-25T00:00:00.000Z',
  },
  key: `LEX1.datos-${id}.firma`,
});

const email: LicenseEmail = {
  to: 'contacto@ejemplo.mx',
  holder: 'Pérez & <Asociados>',
  licenses: [license('LC-20261025-AAAA0001'), license('LC-20261025-AAAA0002')],
  downloadUrl: 'https://lexcorporativo.com.mx/descargar',
  supportEmail: 'admin@lexcorporativo.com.mx',
};

describe('correo de licencia', () => {
  it('incluye cada clave anual, su folio, su vigencia y cómo activarla', () => {
    const { subject, text, html } = licenseEmailContent(email);
    expect(subject).toBe('Tus claves de licencia de Lex Corporativo');
    for (const item of email.licenses) {
      expect(text).toContain(item.key);
      expect(html).toContain(item.key);
      expect(text).toContain(item.claims.id);
    }
    expect(text).toContain('2027');
    expect(text).toContain('Configuración › Licencia');
    expect(text).toContain(email.downloadUrl);
    expect(html).toContain('Pérez &amp; &lt;Asociados&gt;');
    expect(html).not.toContain('<Asociados>');
  });

  it('envía con llave de idempotencia y falla si Resend no acepta el envío', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    await sendLicenseEmail(email, { apiKey: 're_test', from: 'Lex Corporativo <licencias@lexcorporativo.com.mx>', idempotencyKey: 'licencia-cs_1', fetchImpl });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer re_test', 'Idempotency-Key': 'licencia-cs_1' });
    expect(JSON.parse(init.body)).toMatchObject({ to: ['contacto@ejemplo.mx'], reply_to: 'admin@lexcorporativo.com.mx' });

    fetchImpl.mockResolvedValue(new Response('{}', { status: 422 }));
    await expect(
      sendLicenseEmail(email, { apiKey: 're_test', from: 'x@lexcorporativo.com.mx', idempotencyKey: 'licencia-cs_1', fetchImpl })
    ).rejects.toThrow(/422/);
  });
});

describe('remitente del correo de licencias', () => {
  it('usa el remitente por omisión cuando la variable falta o está vacía', () => {
    expect(licenseEmailFrom(undefined)).toBe('Lex Corporativo <licencias@lexcorporativo.com.mx>');
    expect(licenseEmailFrom('')).toBe('Lex Corporativo <licencias@lexcorporativo.com.mx>');
    expect(licenseEmailFrom('  ')).toBe('Lex Corporativo <licencias@lexcorporativo.com.mx>');
    expect(licenseEmailFrom('Lex <l@ejemplo.mx>')).toBe('Lex <l@ejemplo.mx>');
  });
});
