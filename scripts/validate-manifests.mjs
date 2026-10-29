import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hex64 = /^[a-f0-9]{64}$/i;
const STORE_STATUSES = ['certifying', 'published'];

/**
 * Comprueba release-manifest.json y corpus-manifest.json (§7) y devuelve la lista de problemas, vacía si todo
 * está bien. `env` aporta SITE_PHASE, COMMERCE_PREVIEW y VERCEL_ENV.
 */
export function validateManifests({ release, corpus, env = process.env }) {
  const errors = [];
  const fail = (message) => errors.push(message);

  if (release.schemaVersion !== 1) {
    fail(`release.schemaVersion inválido: ${release.schemaVersion}`);
  }
  if (corpus.schemaVersion !== 1) {
    fail(`corpus.schemaVersion inválido: ${corpus.schemaVersion}`);
  }

  if (!hex64.test(release.installer?.sha256 ?? '')) {
    fail('release.installer.sha256 debe tener exactamente 64 caracteres hexadecimales.');
  }
  if (!hex64.test(release.corpus?.manifestSha256 ?? '')) {
    fail('release.corpus.manifestSha256 debe tener exactamente 64 caracteres hexadecimales.');
  }

  // Coherencia entre release-manifest y corpus-manifest
  if (release.corpus.laws !== corpus.summary.configuredLaws) {
    fail(`Discrepancia en número de leyes: release (${release.corpus.laws}) vs corpus (${corpus.summary.configuredLaws}).`);
  }
  if (release.corpus.provisions !== corpus.summary.corpusEntries) {
    fail(`Discrepancia en disposiciones: release (${release.corpus.provisions}) vs corpus (${corpus.summary.corpusEntries}).`);
  }
  if (release.corpus.version !== corpus.corpusVersion) {
    fail(`Discrepancia en versión del corpus: release (${release.corpus.version}) vs corpus (${corpus.corpusVersion}).`);
  }
  if (!Array.isArray(corpus.laws) || corpus.laws.length !== corpus.summary.configuredLaws) {
    fail(`El arreglo corpus.laws (${corpus.laws?.length}) no coincide con configuredLaws (${corpus.summary.configuredLaws}).`);
  }

  const sumEntries = (corpus.laws ?? []).reduce((acc, law) => acc + (law.structure?.entries ?? 0), 0);
  if (sumEntries !== corpus.summary.corpusEntries) {
    fail(`La suma de entradas por ley (${sumEntries}) no coincide con corpusEntries (${corpus.summary.corpusEntries}).`);
  }

  const distribution = release.distribution ?? 'direct';
  if (distribution !== 'microsoft-store' && distribution !== 'direct') {
    fail(`release.distribution inválido: ${distribution}. Use "microsoft-store" o "direct".`);
  }

  // Estado de la app en Microsoft Store: gobierna la descarga y el lanzamiento (storeStatus).
  if (distribution === 'microsoft-store' && !STORE_STATUSES.includes(release.storeStatus)) {
    fail('release.storeStatus debe ser "certifying" o "published" con distribution "microsoft-store".');
  }

  // Regla §2 y §7: el sitio comercial sólo abre en Fase 1 / canal stable mediante Microsoft Store (firmado por Microsoft)
  // o mediante instalador directo con firma Authenticode.
  const effectivePhase = Number(env.SITE_PHASE ?? release.sitePhase ?? 0);

  if (release.channel === 'stable' || effectivePhase >= 1) {
    if (distribution === 'microsoft-store') {
      const storeUrlRegex = /^https:\/\/apps\.microsoft\.com\/detail\/[A-Za-z0-9]+$/i;
      if (typeof release.storeUrl !== 'string' || !storeUrlRegex.test(release.storeUrl)) {
        fail('Con distribution "microsoft-store" en Fase 1 / canal stable, release.storeUrl debe ser un enlace válido de Microsoft Store.');
      }
      if (typeof release.storeId !== 'string' || !/^[A-Za-z0-9]{10,16}$/.test(release.storeId)) {
        fail('Con distribution "microsoft-store" en Fase 1 / canal stable, release.storeId es obligatorio.');
      }
      if (release.installer.signed !== true && release.installer.url !== null) {
        fail('Con instalador directo sin firma (signed: false), installer.url debe permanecer en null.');
      }
    } else {
      if (release.installer.signed !== true) {
        fail('Regla §2/§7 violada: no se permite publicar Fase 1 ni canal "stable" con un instalador directo sin firma (signed: false).');
      }
      if (!release.installer.signer || !release.installer.thumbprint || !release.installer.url) {
        fail('En Fase 1 / canal stable con distribución directa son obligatorios installer.signer, installer.thumbprint e installer.url.');
      }
    }
  }

  if (effectivePhase >= 1 && distribution === 'microsoft-store' && release.storeStatus !== 'published') {
    fail('Fase 1 exige release.storeStatus "published": la venta sólo abre con la app publicada en Microsoft Store.');
  }

  // La vista previa de la venta usa claves de prueba de Stripe: nunca en producción.
  if (env.COMMERCE_PREVIEW === '1' && env.VERCEL_ENV === 'production') {
    fail('COMMERCE_PREVIEW=1 no se permite en producción (VERCEL_ENV=production).');
  }

  if (effectivePhase === 0 && release.installer.signed === false && release.installer.url !== null) {
    fail('En Fase 0 con instalador sin firma, installer.url debe ser null para impedir la exposición de binarios no firmados.');
  }

  return errors;
}

// Línea de comandos: `node scripts/validate-manifests.mjs` (prebuild y CI).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rootDir = process.cwd();
  const releasePath = path.join(rootDir, 'src', 'data', 'release-manifest.json');
  const corpusPath = path.join(rootDir, 'src', 'data', 'corpus-manifest.json');

  const exit = (message) => {
    console.error(`\x1b[31m[validate-manifests] ERROR:\x1b[0m ${message}`);
    process.exit(1);
  };

  if (!fs.existsSync(releasePath)) exit(`No existe ${releasePath}`);
  if (!fs.existsSync(corpusPath)) exit(`No existe ${corpusPath}`);

  const release = JSON.parse(fs.readFileSync(releasePath, 'utf8'));
  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  const errors = validateManifests({ release, corpus });

  if (errors.length > 0) {
    for (const message of errors) console.error(`\x1b[31m[validate-manifests] ERROR:\x1b[0m ${message}`);
    process.exit(1);
  }

  const effectivePhase = Number(process.env.SITE_PHASE ?? release.sitePhase ?? 0);
  console.log(
    `\x1b[32m[validate-manifests] OK:\x1b[0m Fase ${effectivePhase} · Canal ${release.distribution ?? 'direct'} · Versión ${release.version} (${release.channel}) · Corpus ${corpus.corpusVersion} (${corpus.summary.configuredLaws} ordenamientos, ${corpus.summary.corpusEntries} disposiciones).`
  );
}
