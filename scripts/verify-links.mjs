import fs from 'node:fs';
import path from 'node:path';

// Con la venta activa el adaptador de Vercel deja las páginas estáticas en dist/client/.
const distRoot = path.join(process.cwd(), 'dist');
const distDir = fs.existsSync(path.join(distRoot, 'client', 'index.html')) ? path.join(distRoot, 'client') : distRoot;

if (!fs.existsSync(distDir)) {
  console.error('\x1b[31m[verify-links] ERROR:\x1b[0m No existe el directorio dist/. Ejecuta astro build primero.');
  process.exit(1);
}

function walk(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, list);
    } else {
      list.push(full);
    }
  }
  return list;
}

const htmlFiles = walk(distDir).filter((f) => f.endsWith('.html'));
const hrefSrcRegex = /\b(?:href|src|srcset)=["']([^"']+)["']/gi;

let checkedCount = 0;

for (const htmlFile of htmlFiles) {
  const html = fs.readFileSync(htmlFile, 'utf8');
  const ids = new Set(
    Array.from(html.matchAll(/\bid=["']([^"']+)["']/gi), (m) => m[1])
  );

  for (const match of html.matchAll(hrefSrcRegex)) {
    const rawValue = match[1].trim();
    // srcset puede tener múltiples candidatos separados por coma
    const urls = rawValue.split(',').map((part) => part.trim().split(/\s+/)[0]);

    for (const url of urls) {
      if (
        !url ||
        url.startsWith('http://') ||
        url.startsWith('https://') ||
        url.startsWith('ms-windows-store:') ||
        url.startsWith('mailto:') ||
        url.startsWith('tel:') ||
        url.startsWith('data:')
      ) {
        continue;
      }

      checkedCount++;

      if (url.startsWith('#')) {
        const anchor = url.slice(1);
        if (anchor && !ids.has(anchor)) {
          console.error(
            `\x1b[31m[verify-links] ERROR:\x1b[0m Ancla rota #${anchor} en ${path.relative(distDir, htmlFile)}`
          );
          process.exit(1);
        }
        continue;
      }

      const [pathnamePart, hashPart] = url.split('#');
      const normalizedPath = pathnamePart || '/';
      const candidateFile = normalizedPath.endsWith('/')
        ? path.join(distDir, normalizedPath, 'index.html')
        : path.extname(normalizedPath)
          ? path.join(distDir, normalizedPath)
          : path.join(distDir, normalizedPath, 'index.html');

      if (!fs.existsSync(candidateFile)) {
        console.error(
          `\x1b[31m[verify-links] ERROR:\x1b[0m Enlace o recurso roto "${url}" en ${path.relative(distDir, htmlFile)}`
        );
        process.exit(1);
      }

      if (hashPart && candidateFile.endsWith('.html')) {
        const targetHtml = fs.readFileSync(candidateFile, 'utf8');
        const targetIds = new Set(
          Array.from(targetHtml.matchAll(/\bid=["']([^"']+)["']/gi), (m) => m[1])
        );
        if (!targetIds.has(hashPart)) {
          console.error(
            `\x1b[31m[verify-links] ERROR:\x1b[0m Ancla rota "${url}" hacia ${path.relative(distDir, candidateFile)}`
          );
          process.exit(1);
        }
      }
    }
  }
}

console.log(
  `\x1b[32m[verify-links] OK:\x1b[0m ${checkedCount} enlaces, anclas y recursos locales verificados en ${htmlFiles.length} páginas compiladas.`
);
