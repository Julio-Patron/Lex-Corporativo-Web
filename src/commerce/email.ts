// Correo con las claves de licencia anual, enviado por SMTP desde el buzón del dominio (correo profesional de GoDaddy).
import type { IssuedLicense } from './license';
import { DEVICES_PER_LICENSE } from '../lib/commerce';

export interface LicenseEmail {
  to: string;
  holder: string;
  licenses: IssuedLicense[];
  downloadUrl: string;
  supportEmail: string;
}

const SINGLE_EMAIL_REGEX = /^[^\s<>@,"';:\\()[\]\x00-\x1f\x7f]+@[^\s<>@,"';:\\()[\]\x00-\x1f\x7f]+\.[^\s<>@,"';:\\()[\]\x00-\x1f\x7f]{2,}$/;

/** Valida que el destinatario sea una única dirección de correo sin saltos de línea ni cabeceras inyectadas. */
export function normalizeRecipientEmail(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254 || !SINGLE_EMAIL_REGEX.test(trimmed)) {
    throw new Error('Dirección de correo del destinatario inválida.');
  }
  return trimmed;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

function formatExpiration(iso: string | null): string {
  if (!iso) return 'sin vencimiento';
  const formatted = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(iso)
  );
  return `vigente hasta el ${formatted}`;
}

export const DEFAULT_LICENSE_EMAIL_FROM = 'Lex Corporativo <admin@lexcorporativo.com.mx>';

/** Remitente configurado (LICENSE_EMAIL_FROM) o el de omisión si falta o está vacío. */
export function licenseEmailFrom(configured: string | undefined): string {
  return configured?.trim() || DEFAULT_LICENSE_EMAIL_FROM;
}

export function licenseEmailContent({ holder, licenses, downloadUrl, supportEmail }: Omit<LicenseEmail, 'to'>) {
  const plural = licenses.length > 1;
  const subject = plural ? 'Tus claves de licencia de Lex Corporativo' : 'Tu clave de licencia de Lex Corporativo';
  const vigencia = formatExpiration(licenses[0]?.claims.expiresAt ?? null);
  const steps = [
    `Descarga e instala Lex Corporativo: ${downloadUrl}`,
    'Abre Configuración › Licencia.',
    plural ? 'Pega una clave en cada equipo autorizado y pulsa Activar.' : 'Pega la clave y pulsa Activar.',
  ];
  const keyLines = licenses.map((license, index) =>
    plural ? `Licencia ${index + 1} (folio ${license.claims.id}):\n${license.key}` : `Folio ${license.claims.id}:\n${license.key}`
  );
  const text = [
    `Gracias por tu compra. Tu licencia anual está a nombre de ${holder} (${vigencia}, hasta ${DEVICES_PER_LICENSE} equipos personales con Windows por licencia).`,
    '',
    ...keyLines.flatMap((line) => [line, '']),
    'Para activarla:',
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    '',
    `Guarda este correo. Si necesitas ayuda o tu factura (CFDI 4.0), escribe a ${supportEmail}.`,
  ].join('\n');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#0F172A;max-width:600px">
<p>Gracias por tu compra. Tu licencia anual está a nombre de <strong>${escapeHtml(holder)}</strong> (${escapeHtml(vigencia)}, hasta ${DEVICES_PER_LICENSE} equipos personales con Windows por licencia).</p>
${licenses
  .map(
    (license, index) =>
      `<p style="margin:20px 0 6px;font-weight:bold">${plural ? `Licencia ${index + 1} · ` : ''}Folio ${escapeHtml(license.claims.id)}</p>
<p style="margin:0;padding:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-family:Consolas,monospace;font-size:13px;word-break:break-all">${escapeHtml(license.key)}</p>`
  )
  .join('\n')}
<p style="margin-top:24px;font-weight:bold">Para activarla</p>
<ol>${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
<p>Guarda este correo. Si necesitas ayuda o tu factura (CFDI 4.0), escribe a <a href="mailto:${supportEmail}">${supportEmail}</a>.</p>
</div>`;
  return { subject, text, html };
}

/** Lo mínimo que se necesita de un transporte de nodemailer; así los tests no abren conexiones. */
export interface MailTransport {
  sendMail(message: { from: string; to: string; replyTo: string; subject: string; text: string; html: string }): Promise<unknown>;
}

/** Envía el correo por el transporte dado. Si el servidor lo rechaza, el error se propaga y el webhook reintenta. */
export async function sendLicenseEmail(email: LicenseEmail, { transport, from }: { transport: MailTransport; from: string }): Promise<void> {
  const to = normalizeRecipientEmail(email.to);
  const { subject, text, html } = licenseEmailContent(email);
  await transport.sendMail({ from, to, replyTo: email.supportEmail, subject, text, html });
}
