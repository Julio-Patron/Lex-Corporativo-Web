import type { APIRoute } from 'astro';
import { commerceEnabled } from '../lib/commerce';

export const GET: APIRoute = ({ site }) => {
  const baseUrl = site?.toString().replace(/\/$/, '') ?? 'https://lexcorporativo.com.mx';
  const lastMod = new Date().toISOString().slice(0, 10);
  const pages = [
    { path: '/', priority: '1.0' },
    ...(commerceEnabled ? [{ path: '/descargar', priority: '0.8' }] : []),
    { path: '/privacidad', priority: '0.7' },
    { path: '/terminos', priority: '0.6' },
    { path: '/reembolsos', priority: '0.6' },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    (p) => `  <url>
    <loc>${baseUrl}${p.path === '/' ? '' : p.path}</loc>
    <lastmod>${lastMod}</lastmod>
    <priority>${p.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
