import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getTransformedRoutes, type Header, type Redirect, type RouteWithSrc } from '@vercel/routing-utils';
import { describe, expect, it } from 'vitest';
import { applySecurityHeaders, INLINE_JS_CLASS_SHA256, SECURITY_HEADERS } from './lib/security-headers';

const rootDir = process.cwd();

describe('cabeceras HTTP y redirección canónica (vercel.json)', () => {
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8')) as {
    redirects: Redirect[];
    headers: Header[];
  };

  it('compila rutas válidas con @vercel/routing-utils', () => {
    const result = getTransformedRoutes({
      redirects: vercelConfig.redirects,
      headers: vercelConfig.headers,
    });
    expect(result.error).toBeNull();
    expect(result.routes?.length).toBeGreaterThan(0);
  });

  it('redirige www.lexcorporativo.com.mx al dominio raíz con 308 permanente tanto en / como en subrutas', () => {
    const wwwRedirect = vercelConfig.redirects.find((rule) =>
      rule.has?.some((cond) => cond.type === 'host' && cond.value === 'www.lexcorporativo.com.mx')
    );
    expect(wwwRedirect).toBeDefined();
    expect(wwwRedirect?.permanent).toBe(true);
    expect(wwwRedirect?.destination).toBe('https://lexcorporativo.com.mx/$1');

    const { routes } = getTransformedRoutes({ redirects: vercelConfig.redirects });
    const compiledRedirect = routes?.find(
      (route): route is RouteWithSrc => 'src' in route && route.status === 308
    );
    expect(compiledRedirect).toBeDefined();
    const regex = new RegExp(compiledRedirect!.src);
    const locationTemplate = String(compiledRedirect!.headers?.Location ?? '');
    expect(regex.test('/')).toBe(true);
    expect('/'.replace(regex, locationTemplate)).toBe('https://lexcorporativo.com.mx/');
    expect('/descargar'.replace(regex, locationTemplate)).toBe('https://lexcorporativo.com.mx/descargar');
  });

  it('sincroniza las cabeceras globales de vercel.json con SECURITY_HEADERS', () => {
    const globalRule = vercelConfig.headers.find((rule) => rule.source === '/(.*)');
    expect(globalRule).toBeDefined();
    const mapped = Object.fromEntries((globalRule?.headers ?? []).map(({ key, value }) => [key, value]));
    expect(mapped).toEqual(SECURITY_HEADERS);
    expect(mapped['Strict-Transport-Security']).toContain('includeSubDomains');
    expect(mapped['Strict-Transport-Security']).toContain('preload');
    expect(mapped['X-Content-Type-Options']).toBe('nosniff');
    expect(mapped['X-Frame-Options']).toBe('DENY');
    expect(mapped['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(mapped['Permissions-Policy']).toContain('camera=()');
    expect(mapped['Content-Security-Policy']).toContain("default-src 'self'");
    expect(mapped['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(mapped['Content-Security-Policy']).toContain('https://checkout.stripe.com');
  });

  it('protege /comprar/gracias con Referrer-Policy: no-referrer y Cache-Control: no-store', () => {
    const graciasRule = vercelConfig.headers.find((rule) => rule.source === '/comprar/gracias');
    expect(graciasRule).toBeDefined();
    const mapped = Object.fromEntries((graciasRule?.headers ?? []).map(({ key, value }) => [key, value]));
    expect(mapped['Referrer-Policy']).toBe('no-referrer');
    expect(mapped['Cache-Control']).toBe('no-store');

    const headers = new Headers();
    applySecurityHeaders(headers, { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    expect(headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(headers.get('Cache-Control')).toBe('no-store');
    expect(headers.get('Content-Security-Policy')).toBe(SECURITY_HEADERS['Content-Security-Policy']);
  });

  it('mantiene sincronizado el hash SHA-256 del único script en línea de BaseLayout.astro', () => {
    const baseLayout = fs.readFileSync(path.join(rootDir, 'src', 'layouts', 'BaseLayout.astro'), 'utf8');
    const inlineMatches = [...baseLayout.matchAll(/<script\s+is:inline>([\s\S]*?)<\/script>/g)];
    expect(inlineMatches).toHaveLength(1);
    const digest = crypto.createHash('sha256').update(inlineMatches[0][1], 'utf8').digest('base64');
    expect(`sha256-${digest}`).toBe(INLINE_JS_CLASS_SHA256);
    expect(baseLayout).toContain(".replace(/</g, '\\\\u003c')");
  });

  it('publica /.well-known/security.txt vigente conforme a RFC 9116', () => {
    const securityTxt = fs.readFileSync(path.join(rootDir, 'public', '.well-known', 'security.txt'), 'utf8');
    expect(securityTxt).toContain('Contact: mailto:admin@lexcorporativo.com.mx');
    expect(securityTxt).toContain('Preferred-Languages: es');
    expect(securityTxt).toContain('Canonical: https://lexcorporativo.com.mx/.well-known/security.txt');
    const expiresMatch = securityTxt.match(/^Expires:\s*(.+)$/m);
    expect(expiresMatch).not.toBeNull();
    const expiresDate = new Date(expiresMatch![1].trim());
    expect(Number.isNaN(expiresDate.getTime())).toBe(false);
    expect(expiresDate.getTime()).toBeGreaterThan(Date.now());
  });
});
