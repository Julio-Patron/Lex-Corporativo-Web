// Correo con las claves de licencia, enviado con la API de Resend.
import type { IssuedLicense } from './license';

export interface LicenseEmail {
  to: string;
  holder: string;
  licenses: IssuedLicense[];
  downloadUrl: string;
  supportEmail: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

export function licenseEmailContent({ holder, licenses, downloadUrl, supportEmail }: Omit<LicenseEmail, 'to'>) {
  const plural = licenses.length > 1;
  const subject = plural ? 'Tus claves de licencia de Lex Corporativo' : 'Tu clave de licencia de Lex Corporativo';
  const steps = [
    `Descarga e instala Lex Corporativo: ${downloadUrl}`,
    'Abre Configuración › Licencia.',
    plural ? 'Pega una clave en cada computadora y pulsa Activar.' : 'Pega la clave y pulsa Activar.',
  ];
  const keyLines = licenses.map((license, index) =>
    plural ? `Computadora ${index + 1} (folio ${license.claims.id}):\n${license.key}` : `Folio ${license.claims.id}:\n${license.key}`
  );
  const text = [
    `Gracias por tu compra. La licencia está a nombre de ${holder}, por computadora y sin vencimiento.`,
    '',
    ...keyLines.flatMap((line) => [line, '']),
    'Para activarla:',
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    '',
    `Guarda este correo. Si necesitas ayuda o tu factura, escribe a ${supportEmail}.`,
  ].join('\n');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#0F172A;max-width:600px">
<p>Gracias por tu compra. La licencia está a nombre de <strong>${escapeHtml(holder)}</strong>, por computadora y sin vencimiento.</p>
${licenses
  .map(
    (license, index) =>
      `<p style="margin:20px 0 6px;font-weight:bold">${plural ? `Computadora ${index + 1} · ` : ''}Folio ${escapeHtml(license.claims.id)}</p>
<p style="margin:0;padding:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-family:Consolas,monospace;font-size:13px;word-break:break-all">${escapeHtml(license.key)}</p>`
  )
  .join('\n')}
<p style="margin-top:24px;font-weight:bold">Para activarla</p>
<ol>${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
<p>Guarda este correo. Si necesitas ayuda o tu factura, escribe a <a href="mailto:${supportEmail}">${supportEmail}</a>.</p>
</div>`;
  return { subject, text, html };
}

/** Envía el correo. La llave de idempotencia evita duplicados si el webhook y la página de confirmación coinciden. */
export async function sendLicenseEmail(
  email: LicenseEmail,
  { apiKey, from, idempotencyKey, fetchImpl = fetch }: { apiKey: string; from: string; idempotencyKey: string; fetchImpl?: typeof fetch }
): Promise<void> {
  const { subject, text, html } = licenseEmailContent(email);
  const response = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ from, to: [email.to], reply_to: email.supportEmail, subject, text, html }),
  });
  if (!response.ok) {
    throw new Error(`Resend respondió ${response.status} al enviar la licencia.`);
  }
}
