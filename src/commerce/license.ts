// Claves de licencia con el formato que verifica la app (repositorio Lex-Corporativo-Desktop-app:
// docs/licencias.md, scripts/license-keys.mjs y src/main/lib/license.ts):
//   LEX1.<datos JSON en base64url>.<firma Ed25519 en base64url>, la firma cubre `LEX1.<datos>`.
// Cada clave se deriva de la sesión de Checkout: la misma compra produce siempre las mismas claves,
// así el webhook, la página de confirmación y los reintentos de Stripe entregan lo mismo.
import crypto from 'node:crypto';

export const LICENSE_PREFIX = 'LEX1';
export const LICENSE_PLAN = 'Anual';
export const LICENSE_DURATION_DAYS = 365;
const DAY_SECONDS = 24 * 60 * 60;

/** Llave pública que lleva la app (LICENSE_PUBLIC_KEY_SPKI). Una clave firmada con otra llave no se activa. */
export const APP_LICENSE_PUBLIC_KEY_SPKI = 'MCowBQYDK2VwAyEAprEwYKykEswMnNIZLdynBFDhShd5YDbeMfQ4SaCE954=';

export interface LicenseClaims {
  v: 1;
  id: string;
  holder: string;
  email?: string;
  plan: string;
  issuedAt: string;
  expiresAt: string | null;
}

export interface IssuedLicense {
  claims: LicenseClaims;
  key: string;
}

/** Lo que se necesita de una sesión de Checkout pagada para emitir sus licencias. */
export interface LicenseOrder {
  sessionId: string;
  /** Segundos desde 1970, como `created` de Stripe. */
  createdAt: number;
  holder: string;
  email?: string | null;
  quantity: number;
}

export function signLicense(claims: LicenseClaims, privateKey: crypto.KeyObject): string {
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const signingInput = `${LICENSE_PREFIX}.${payload}`;
  const signature = crypto.sign(null, Buffer.from(signingInput, 'utf8'), privateKey).toString('base64url');
  return `${signingInput}.${signature}`;
}

/** Lee la llave privada Ed25519 (PEM PKCS#8) guardada en LICENSE_SIGNING_KEY. Admite `\n` escritos como texto. */
export function readSigningKey(pem: string): crypto.KeyObject {
  const key = crypto.createPrivateKey(pem.includes('\\n') ? pem.replaceAll('\\n', '\n') : pem);
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('LICENSE_SIGNING_KEY debe ser una llave privada Ed25519.');
  return key;
}

/** true si la llave privada corresponde a la pública que lleva la app. */
export function matchesAppPublicKey(privateKey: crypto.KeyObject): boolean {
  const spki = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'der' }).toString('base64');
  return spki === APP_LICENSE_PUBLIC_KEY_SPKI;
}

const clean = (value: string, max: number) => value.replace(/\s+/g, ' ').trim().slice(0, max);

export function licenseClaims(order: LicenseOrder, index: number): LicenseClaims {
  const issuedAt = new Date(order.createdAt * 1000).toISOString();
  const expiresAt = new Date((order.createdAt + LICENSE_DURATION_DAYS * DAY_SECONDS) * 1000).toISOString();
  const suffix = crypto.createHash('sha256').update(`${order.sessionId}:${index}`).digest('hex').slice(0, 8).toUpperCase();
  const email = order.email ? clean(order.email, 200) : '';
  // El orden de las propiedades forma parte de la firma: es el mismo que usa license-issue.mjs.
  return {
    v: 1,
    id: `LC-${issuedAt.slice(0, 10).replaceAll('-', '')}-${suffix}`,
    holder: clean(order.holder, 120),
    ...(email ? { email } : {}),
    plan: LICENSE_PLAN,
    issuedAt,
    expiresAt,
  };
}

/** Una clave anual por licencia comprada. */
export function issueLicenses(order: LicenseOrder, privateKey: crypto.KeyObject): IssuedLicense[] {
  if (!Number.isInteger(order.quantity) || order.quantity < 1) throw new Error('La compra no tiene licencias.');
  if (!clean(order.holder, 120)) throw new Error('La compra no tiene titular.');
  return Array.from({ length: order.quantity }, (_, index) => {
    const claims = licenseClaims(order, index);
    return { claims, key: signLicense(claims, privateKey) };
  });
}
