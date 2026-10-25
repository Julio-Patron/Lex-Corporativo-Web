import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const releasePath = path.join(rootDir, 'src', 'data', 'release-manifest.json');
const corpusPath = path.join(rootDir, 'src', 'data', 'corpus-manifest.json');

function fail(message) {
  console.error(`\x1b[31m[validate-manifests] ERROR:\x1b[0m ${message}`);
  process.exit(1);
}

if (!fs.existsSync(releasePath)) {
  fail(`No existe ${releasePath}`);
}
if (!fs.existsSync(corpusPath)) {
  fail(`No existe ${corpusPath}`);
}

const release = JSON.parse(fs.readFileSync(releasePath, 'utf8'));
const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));

if (release.schemaVersion !== 1) {
  fail(`release.schemaVersion inválido: ${release.schemaVersion}`);
}
if (corpus.schemaVersion !== 1) {
  fail(`corpus.schemaVersion inválido: ${corpus.schemaVersion}`);
}

const hex64 = /^[a-f0-9]{64}$/i;
if (!hex64.test(release.installer?.sha256 ?? '')) {
  fail('release.installer.sha256 debe tener exactamente 64 caracteres hexadecimales.');
}
if (!hex64.test(release.corpus?.manifestSha256 ?? '')) {
  fail('release.corpus.manifestSha256 debe tener exactamente 64 caracteres hexadecimales.');
}

// Coherencia entre release-manifest y corpus-manifest
if (release.corpus.laws !== corpus.summary.configuredLaws) {
  fail(
    `Discrepancia en número de leyes: release (${release.corpus.laws}) vs corpus (${corpus.summary.configuredLaws}).`
  );
}
if (release.corpus.provisions !== corpus.summary.corpusEntries) {
  fail(
    `Discrepancia en disposiciones: release (${release.corpus.provisions}) vs corpus (${corpus.summary.corpusEntries}).`
  );
}
if (release.corpus.version !== corpus.corpusVersion) {
  fail(
    `Discrepancia en versión del corpus: release (${release.corpus.version}) vs corpus (${corpus.corpusVersion}).`
  );
}
if (!Array.isArray(corpus.laws) || corpus.laws.length !== corpus.summary.configuredLaws) {
  fail(`El arreglo corpus.laws (${corpus.laws?.length}) no coincide con configuredLaws (${corpus.summary.configuredLaws}).`);
}

const sumEntries = corpus.laws.reduce((acc, law) => acc + (law.structure?.entries ?? 0), 0);
if (sumEntries !== corpus.summary.corpusEntries) {
  fail(`La suma de entradas por ley (${sumEntries}) no coincide con corpusEntries (${corpus.summary.corpusEntries}).`);
}

// Regla §2 y §7: el sitio comercial no abre en Fase 1 (venta/descarga pública) ni en canal stable sin firma Authenticode.
const effectivePhase = Number(process.env.SITE_PHASE ?? release.sitePhase ?? 0);

if (release.channel === 'stable' || effectivePhase >= 1) {
  if (release.installer.signed !== true) {
    fail(
      'Regla §2/§7 violada: no se permite publicar Fase 1 ni canal "stable" con un instalador sin firma (signed: false).'
    );
  }
  if (!release.installer.signer || !release.installer.thumbprint || !release.installer.url) {
    fail(
      'En Fase 1 / canal stable son obligatorios installer.signer, installer.thumbprint e installer.url.'
    );
  }
}

// La vista previa de la venta usa claves de prueba de Stripe: nunca en producción.
if (process.env.COMMERCE_PREVIEW === '1' && process.env.VERCEL_ENV === 'production') {
  fail('COMMERCE_PREVIEW=1 no se permite en producción (VERCEL_ENV=production).');
}

if (effectivePhase === 0 && release.installer.signed === false && release.installer.url !== null) {
  fail(
    'En Fase 0 con instalador sin firma, installer.url debe ser null para impedir la exposición de binarios no firmados.'
  );
}

console.log(
  `\x1b[32m[validate-manifests] OK:\x1b[0m Fase ${effectivePhase} · Versión ${release.version} (${release.channel}) · Corpus ${corpus.corpusVersion} (${corpus.summary.configuredLaws} ordenamientos, ${corpus.summary.corpusEntries} disposiciones).`
);
