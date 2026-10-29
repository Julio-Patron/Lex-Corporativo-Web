import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');

// Claims prohibidos expresamente en §5.3 y §6 (Voz) de ESPECIFICACION-SITIO-WEB.md
const FORBIDDEN_PATTERNS = [
  { regex: /100\s*%\s*privado/i, reason: 'Prohibido en §5.3 y §6 Voz ("100 % privado")' },
  {
    regex: /tus datos nunca salen de tu equipo/i,
    reason: 'Prohibido en §5.3 ("tus datos nunca salen de tu equipo" es falso con BYOK)',
  },
  {
    regex: /funciona completamente offline/i,
    reason: 'Prohibido en §5.3 ("funciona completamente offline"; sólo sin IA)',
  },
  { regex: /ia\s+m[aá]gica/i, reason: 'Prohibido en §6 Voz ("IA mágica")' },
  { regex: /sin\s+errores/i, reason: 'Prohibido en §6 Voz ("sin errores")' },
  { regex: /reemplaza\s+al\s+abogado/i, reason: 'Prohibido en §6 Voz ("reemplaza al abogado")' },
  { regex: /resultado\s+garantizado/i, reason: 'Prohibido en §6 Voz ("resultado garantizado")' },
];

const BINARY_EXTENSIONS = new Set(['.exe', '.msi', '.dmg', '.appimage', '.appx', '.msix']);

function walk(dir, fileList = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.astro' || entry.name === '.git') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, fileList);
    } else {
      fileList.push(full);
    }
  }
  return fileList;
}

const allRepoFiles = walk(rootDir);
for (const file of allRepoFiles) {
  const ext = path.extname(file).toLowerCase();
  if (BINARY_EXTENSIONS.has(ext)) {
    console.error(`\x1b[31m[verify-copy-compliance] ERROR:\x1b[0m Binario prohibido en el repositorio web: ${file}`);
    process.exit(1);
  }
}

const srcFiles = walk(srcDir).filter((f) => /\.(astro|ts|tsx|js|md)$/i.test(f));
for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const { regex, reason } of FORBIDDEN_PATTERNS) {
    if (regex.test(content)) {
      console.error(
        `\x1b[31m[verify-copy-compliance] ERROR:\x1b[0m Texto prohibido en ${path.relative(rootDir, file)} → ${reason}`
      );
      process.exit(1);
    }
  }
}

console.log(
  `\x1b[32m[verify-copy-compliance] OK:\x1b[0m ${srcFiles.length} archivos verificados sin claims prohibidos ni binarios en el repositorio.`
);
