import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { indexing, requestHost, siteOrigin } from '../lib/seo';
export const dynamic = 'force-dynamic';
// Só o domínio comercial configurado (SITE_URL) é liberado; Railway, localhost e homologação ficam bloqueados.
// robots.txt não é proteção: /admin e /api continuam exigindo login e autorização reais.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = requestHost(await headers());
  if (!indexing(host).allowed) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: ['/', '/api/media/', '/api/catalog'], disallow: ['/api/', '/admin', '/admin.html', '/preview.html', '/reset.html'] }, sitemap: siteOrigin() + '/sitemap.xml' };
}
