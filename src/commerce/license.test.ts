import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { issueLicenses, licenseClaims, matchesAppPublicKey, readSigningKey, signLicense, type LicenseOrder } from './license';

const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');

const order: LicenseOrder = {
  sessionId: 'cs_test_a1B2c3',
  createdAt: Date.UTC(2026, 9, 25, 18, 30) / 1000,
  holder: '  Despacho  Pérez, S.C. ',
  email: 'contacto@ejemplo.mx',
  quantity: 2,
};

// Misma comprobación que verifyLicenseKey de la app (src/main/lib/license.ts).
function verifyLikeApp(key: string) {
  const parts = key.replace(/\s+/g, '').split('.');
  expect(parts).toHaveLength(3);
  expect(parts[0]).toBe('LEX1');
  const signature = Buffer.from(parts[2], 'base64url');
  expect(signature).toHaveLength(64);
  expect(crypto.verify(null, Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8'), publicKey, signature)).toBe(true);
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
}

describe('licencias', () => {
  it('emite claves anuales (365 días) que la app acepta', () => {
    const licenses = issueLicenses(order, privateKey);
    expect(licenses).toHaveLength(2);
    for (const license of licenses) {
      const claims = verifyLikeApp(license.key);
      expect(claims).toEqual(license.claims);
      expect(claims).toMatchObject({
        v: 1,
        holder: 'Despacho Pérez, S.C.',
        email: 'contacto@ejemplo.mx',
        plan: 'Anual',
        issuedAt: '2026-10-25T18:30:00.000Z',
        expiresAt: '2027-10-25T18:30:00.000Z',
      });
      expect(claims.id).toMatch(/^LC-20261025-[0-9A-F]{8}$/);
      expect(claims.id.length).toBeLessThanOrEqual(64);
    }
    expect(licenses[0].claims.id).not.toBe(licenses[1].claims.id);
  });

  it('firma igual que scripts/license-keys.mjs de la app: propiedades en el mismo orden', () => {
    expect(Object.keys(licenseClaims(order, 0))).toEqual(['v', 'id', 'holder', 'email', 'plan', 'issuedAt', 'expiresAt']);
    expect(Object.keys(licenseClaims({ ...order, email: null }, 0))).toEqual(['v', 'id', 'holder', 'plan', 'issuedAt', 'expiresAt']);
  });

  it('la misma compra produce las mismas claves', () => {
    expect(issueLicenses(order, privateKey)).toEqual(issueLicenses(order, privateKey));
    expect(issueLicenses({ ...order, sessionId: 'cs_test_otra' }, privateKey)[0].key).not.toBe(issueLicenses(order, privateKey)[0].key);
  });

  it('una clave alterada no pasa la comprobación', () => {
    const [license] = issueLicenses(order, privateKey);
    const forged = signLicense({ ...license.claims, holder: 'Otro titular' }, crypto.generateKeyPairSync('ed25519').privateKey);
    const [prefix, payload] = forged.split('.');
    const signature = Buffer.from(license.key.split('.')[2], 'base64url');
    expect(crypto.verify(null, Buffer.from(`${prefix}.${payload}`), publicKey, signature)).toBe(false);
  });

  it('respeta los límites de la app', () => {
    const claims = licenseClaims({ ...order, holder: 'x'.repeat(300), email: `${'y'.repeat(250)}@ejemplo.mx` }, 0);
    expect(claims.holder).toHaveLength(120);
    expect(claims.email!.length).toBeLessThanOrEqual(200);
  });

  it('rechaza compras sin licencias o sin titular', () => {
    expect(() => issueLicenses({ ...order, quantity: 0 }, privateKey)).toThrow();
    expect(() => issueLicenses({ ...order, holder: '   ' }, privateKey)).toThrow();
  });

  it('lee la llave privada aunque los saltos de línea vengan escritos como \\n', () => {
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    expect(readSigningKey(pem.replaceAll('\n', '\\n')).asymmetricKeyType).toBe('ed25519');
    const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    expect(() => readSigningKey(rsa)).toThrow(/Ed25519/);
  });

  it('distingue una llave que no es la de la app', () => {
    expect(matchesAppPublicKey(privateKey)).toBe(false);
  });
});

// Prueba cruzada con el repositorio de la app (src/main/lib/license.test.ts, «clave emitida por el sitio»).
// Los dos repos derivan la misma llave desechable de esta semilla y comparten la cadena literal: si aquí cambia
// el contenido o el orden del payload, esta prueba falla; si la app cambia su comprobación, falla la suya.
// La llave real de producción no interviene.
const CROSS_CHECK_SEED = 'lex-corporativo-prueba-cruzada-licencias-0001';
const CROSS_CHECK_ORDER: LicenseOrder = {
  sessionId: 'cs_test_prueba_cruzada',
  createdAt: Date.UTC(2026, 10, 2, 15, 0) / 1000,
  holder: 'Despacho de Prueba Cruzada, S.C.',
  email: 'prueba@ejemplo.mx',
  quantity: 1,
};
const CROSS_CHECK_KEY =
  'LEX1.eyJ2IjoxLCJpZCI6IkxDLTIwMjYxMTAyLTI1OURBQ0QzIiwiaG9sZGVyIjoiRGVzcGFjaG8gZGUgUHJ1ZWJhIENydXphZGEsIFMuQy4iLCJlbWFpbCI6InBydWViYUBlamVtcGxvLm14IiwicGxhbiI6IkFudWFsIiwiaXNzdWVkQXQiOiIyMDI2LTExLTAyVDE1OjAwOjAwLjAwMFoiLCJleHBpcmVzQXQiOiIyMDI3LTExLTAyVDE1OjAwOjAwLjAwMFoifQ.CsXCCH5l1Yiwi9fooA2eN2L5Deq36d2-zVrccwe2eVq2MLTpmHmZvJUoHvCQCufRj-s1yTQND3QkXteYy1q2DA';

function crossCheckPrivateKey(): crypto.KeyObject {
  const seed = crypto.createHash('sha256').update(CROSS_CHECK_SEED, 'utf8').digest();
  // PKCS#8 DER de una llave privada Ed25519: cabecera fija + semilla de 32 bytes.
  const pkcs8 = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]);
  return crypto.createPrivateKey({ key: pkcs8, format: 'der', type: 'pkcs8' });
}

describe('prueba cruzada con la app', () => {
  it('la clave emitida para el pedido fijo es la que verifica la app', () => {
    const [license] = issueLicenses(CROSS_CHECK_ORDER, crossCheckPrivateKey());
    expect(license.claims).toEqual({
      v: 1,
      id: 'LC-20261102-259DACD3',
      holder: 'Despacho de Prueba Cruzada, S.C.',
      email: 'prueba@ejemplo.mx',
      plan: 'Anual',
      issuedAt: '2026-11-02T15:00:00.000Z',
      expiresAt: '2027-11-02T15:00:00.000Z',
    });
    expect(license.key).toBe(CROSS_CHECK_KEY);
  });
});
