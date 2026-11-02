import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Puente hacia el verificador/sincronizador canónico en Lex-Corporativo-Desktop-app.
// Funciona desde el repositorio web cuando ambos repositorios conviven en el mismo directorio padre.
const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const explicitDesktop = process.argv.find(item => item.startsWith('--desktop-dir='))?.slice('--desktop-dir='.length);

const candidates = [
  explicitDesktop,
  process.env.LEX_DESKTOP_REPO_DIR,
  path.resolve(webRoot, '..', 'Lex-Corporativo-Desktop-app'),
].filter(Boolean);

const desktopRoot = candidates.map(c => path.resolve(c)).find(c =>
  fs.existsSync(path.join(c, 'scripts', 'sync-web-contracts.mjs'))
);

if (!desktopRoot) {
  console.error('\x1b[31m[sync-desktop]\x1b[0m No se encontró Lex-Corporativo-Desktop-app junto a este repositorio (ni en LEX_DESKTOP_REPO_DIR).');
  process.exit(1);
}

const forwardedArgs = process.argv.slice(2).filter(arg => !arg.startsWith('--desktop-dir='));
const scriptPath = path.join(desktopRoot, 'scripts', 'sync-web-contracts.mjs');
const result = spawnSync(
  process.execPath,
  [scriptPath, `--web-dir=${webRoot}`, ...forwardedArgs],
  { cwd: desktopRoot, stdio: 'inherit' },
);
process.exit(result.status ?? 1);
