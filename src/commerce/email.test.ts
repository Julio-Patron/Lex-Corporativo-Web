import { describe, expect, it, vi } from 'vitest';
import {
  licenseEmailContent,
  licenseEmailFrom,
  normalizeRecipientEmail,
  sendLicenseEmail,
  type LicenseEmail,
  type MailTransport,
} from './email';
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

  it('entrega al transporte SMTP el remitente, el destinatario, la respuesta y el contenido', async () => {
    const transport: MailTransport = { sendMail: vi.fn().mockResolvedValue({ messageId: '<1@ejemplo>' }) };
    await sendLicenseEmail(email, { transport, from: 'Lex Corporativo <admin@lexcorporativo.com.mx>' });
    const { subject, text, html } = licenseEmailContent(email);
    expect(transport.sendMail).toHaveBeenCalledWith({
      from: 'Lex Corporativo <admin@lexcorporativo.com.mx>',
      to: 'contacto@ejemplo.mx',
      replyTo: 'admin@lexcorporativo.com.mx',
      subject,
      text,
      html,
    });
  });

  it('propaga el rechazo del servidor de correo para que el webhook reintente', async () => {
    const transport: MailTransport = { sendMail: vi.fn().mockRejectedValue(new Error('535 Authentication failed')) };
    await expect(sendLicenseEmail(email, { transport, from: 'x@lexcorporativo.com.mx' })).rejects.toThrow(/535/);
  });

  it('rechaza destinatarios con CRLF, múltiples direcciones, ángulos o longitud excesiva antes de abrir SMTP', async () => {
    const transport: MailTransport = { sendMail: vi.fn().mockResolvedValue({}) };
    expect(normalizeRecipientEmail('  cliente.fiscal+mx@despacho.com.mx  ')).toBe('cliente.fiscal+mx@despacho.com.mx');

    for (const invalid of [
      '',
      'a@b.mx\r\nBcc: atacante@ejemplo.com',
      'Nombre <cliente@ejemplo.mx>',
      'uno@ejemplo.mx, dos@ejemplo.mx',
      '"inyeccion"@ejemplo.mx',
      `${'a'.repeat(245)}@ejemplo.com.mx`,
    ]) {
      await expect(sendLicenseEmail({ ...email, to: invalid }, { transport, from: 'x@lexcorporativo.com.mx' })).rejects.toThrow(
        /destinatario inválida/
      );
    }
    expect(transport.sendMail).not.toHaveBeenCalled();
  });
});

describe('remitente del correo de licencias', () => {
  it('usa el buzón admin@ cuando la variable falta o está vacía', () => {
    expect(licenseEmailFrom(undefined)).toBe('Lex Corporativo <admin@lexcorporativo.com.mx>');
    expect(licenseEmailFrom('')).toBe('Lex Corporativo <admin@lexcorporativo.com.mx>');
    expect(licenseEmailFrom('  ')).toBe('Lex Corporativo <admin@lexcorporativo.com.mx>');
    expect(licenseEmailFrom('Lex <l@ejemplo.mx>')).toBe('Lex <l@ejemplo.mx>');
  });
});
