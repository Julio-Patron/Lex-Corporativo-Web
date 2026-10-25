import { describe, expect, it } from 'vitest';
import { getCommerceMode } from './commerce-mode.mjs';

describe('modo de venta', () => {
  it('Fase 0 sin vista previa: no se vende', () => {
    expect(getCommerceMode({ sitePhase: 0, env: {} })).toBe('off');
  });

  it('vista previa sólo fuera de producción', () => {
    expect(getCommerceMode({ sitePhase: 0, env: { COMMERCE_PREVIEW: '1', VERCEL_ENV: 'preview' } })).toBe('preview');
    expect(getCommerceMode({ sitePhase: 0, env: { COMMERCE_PREVIEW: '1' } })).toBe('preview');
    expect(getCommerceMode({ sitePhase: 0, env: { COMMERCE_PREVIEW: '1', VERCEL_ENV: 'production' } })).toBe('off');
  });

  it('Fase 1 abre la venta', () => {
    expect(getCommerceMode({ sitePhase: 1, env: {} })).toBe('live');
    expect(getCommerceMode({ sitePhase: 0, env: { SITE_PHASE: '1' } })).toBe('live');
  });
});
