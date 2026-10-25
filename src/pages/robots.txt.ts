import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const baseUrl = site?.toString().replace(/\/$/, '') ?? 'https://lexcorporativo.com.mx';
  const body = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /comprar/

Sitemap: ${baseUrl}/sitemap.xml
`;
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
