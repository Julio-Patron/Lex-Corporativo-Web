import { describe, expect, it } from 'vitest';
import { validateManifests } from './validate-manifests.mjs';
import release from '../src/data/release-manifest.json';
import corpus from '../src/data/corpus-manifest.json';

const withRelease = (overrides: Record<string, unknown>, env: Record<string, string> = {}) =>
  validateManifests({ release: { ...release, ...overrides }, corpus, env });

describe('estado de la tienda', () => {
  it('el manifiesto actual es válido', () => {
    expect(validateManifests({ release, corpus, env: {} })).toEqual([]);
  });

  it('con Microsoft Store, storeStatus es obligatorio y sólo admite certifying o published', () => {
    expect(withRelease({ storeStatus: undefined })).toContainEqual(expect.stringContaining('storeStatus'));
    expect(withRelease({ storeStatus: 'listo' })).toContainEqual(expect.stringContaining('storeStatus'));
  });

  it('la Fase 1 exige la app publicada en Store', () => {
    expect(withRelease({ sitePhase: 1, storeStatus: 'certifying' })).toContainEqual(expect.stringContaining('published'));
    expect(withRelease({ storeStatus: 'certifying' }, { SITE_PHASE: '1' })).toContainEqual(expect.stringContaining('published'));
    expect(withRelease({ sitePhase: 1, storeStatus: 'published', channel: 'stable' })).toEqual([]);
  });
});
