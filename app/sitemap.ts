import type { MetadataRoute } from 'next';
import { sitemapEntries } from '../lib/seo-pages';
export const dynamic = 'force-dynamic';
// Só páginas públicas e canônicas: produtos publicados, categorias e marcas com produtos, páginas institucionais.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> { return await sitemapEntries(); }
