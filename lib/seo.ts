// SEO dinâmico da vitrine. Tudo é derivado dos dados reais cadastrados, de forma determinística:
// nenhum texto inventado, nenhum preço fora do motor de preços, nenhum valor privado.
// Sem dependências: pode ser testado isoladamente (tests/seo.test.mts).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { appOrigin } from './origin';
import { decode } from './catalog';
import { finalPrice, type ActivePromo } from './pricing';

export const STORE_NAME_FALLBACK = 'Acanto Tech';

/* ------------------------------------------------------------------ domínio e indexação */

function cleanOrigin(value: string | undefined): string | null {
  if (!value || !value.trim()) return null;
  try { const u = new URL(value.trim().includes('://') ? value.trim() : `https://${value.trim()}`); return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : null; }
  catch { return null; }
}

/** Domínio canônico das páginas públicas: SITE_URL (ex.: https://acantotech.com); sem ele, a origem do app. */
export function siteOrigin(env: Record<string, string | undefined> = process.env): string {
  return cleanOrigin(env.SITE_URL) || appOrigin(env);
}

/** Host da requisição, como o visitante o digitou (o Railway repassa em x-forwarded-host / host). */
export function requestHost(headers: Headers): string {
  return (headers.get('x-forwarded-host') || headers.get('host') || '').split(',')[0].trim().toLowerCase();
}

/**
 * A indexação só fica liberada quando o domínio comercial foi configurado de propósito (SITE_URL com https)
 * e a página foi pedida exatamente nesse domínio. Railway, localhost e homologação ficam com noindex.
 */
export function indexing(host: string, env: Record<string, string | undefined> = process.env): { allowed: boolean; reason: 'ok' | 'no-site-url' | 'not-https' | 'other-host' } {
  const site = cleanOrigin(env.SITE_URL);
  if (!site) return { allowed: false, reason: 'no-site-url' };
  const u = new URL(site);
  if (u.protocol !== 'https:' || /^(localhost|127\.|0\.0\.0\.0)/.test(u.hostname)) return { allowed: false, reason: 'not-https' };
  if (host && host !== u.host) return { allowed: false, reason: 'other-host' };
  return { allowed: true, reason: 'ok' };
}

/** Domínio técnico do Railway com domínio comercial ativo: as páginas públicas vão para o canônico (sem tocar em /api, /admin…). */
export function canonicalRedirect(host: string, pathname: string, search: string, env: Record<string, string | undefined> = process.env): string | null {
  const site = cleanOrigin(env.SITE_URL);
  if (!site || !site.startsWith('https://')) return null;
  if (!/\.up\.railway\.app$/.test(host) || host === new URL(site).host) return null;
  return site + pathname + search;
}

/* ------------------------------------------------------------------ dados da loja (public/js/config.js) */

export type StoreInfo = { name: string; city: string; whatsapp: string; instagram: string; email: string; cnpj: string; address: string; hours: string };
let storeCache: StoreInfo | null = null;
/** Lê o mesmo arquivo que o dono edita (public/js/config.js). Campos vazios ficam de fora. */
export function storeInfo(root = process.cwd()): StoreInfo {
  if (storeCache) return storeCache;
  const win: any = {};
  try { vm.runInNewContext(fs.readFileSync(path.join(root, 'public', 'js', 'config.js'), 'utf8'), { window: win }, { timeout: 200 }); } catch { /* usa o padrão */ }
  const s = win.STORE || {}, str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  storeCache = { name: str(s.name) || STORE_NAME_FALLBACK, city: str(s.city), whatsapp: str(s.whatsapp).replace(/\D/g, ''), instagram: /^https:\/\//.test(str(s.instagram)) ? str(s.instagram) : '', email: str(s.email), cnpj: str(s.cnpj), address: str(s.address), hours: str(s.hours) };
  return storeCache;
}

/* ------------------------------------------------------------------ textos */

export const norm = (s: string) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function slugify(s: string): string { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80); }
export function esc(s: unknown): string { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]); }
/** JSON-LD dentro de <script>: escapa "<" para não fechar a tag nem abrir comentário. */
export function jsonLd(data: unknown): string { return JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => (c === '\u2028' ? '\\u2028' : '\\u2029')); }
function clip(s: string, max: number): string {
  s = s.replace(/\s+/g, ' ').trim(); if (s.length <= max) return s;
  const cut = s.slice(0, max - 1); const at = cut.lastIndexOf(' ');
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,.;:–-]+$/, '') + '…';
}
function listPt(items: string[], max = 4): string {
  const xs = [...new Set(items.map(x => x.trim()).filter(Boolean))].slice(0, max);
  return xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
}
const lowerFirst = (s: string) => (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const contains = (hay: string, needle: string) => !!needle && norm(hay).includes(norm(needle));

/** Nome de busca do produto: marca quando o nome não a traz + nome + condição. Ex.: "Lenovo IdeaPad 3 Seminovo". */
export function productHeadline(p: { name: string; brand?: string; cond?: string }): string {
  let t = p.name.trim();
  if (p.brand && !contains(t, p.brand) && !/^(outra|outro|outras|diversas|gen[eé]rica)$/i.test(p.brand)) t = p.brand.trim() + ' ' + t;
  if (p.cond && !contains(t, p.cond)) t += ' ' + p.cond.trim();
  return t;
}

export function productTitle(p: any, store = STORE_NAME_FALLBACK): { title: string; auto: string } {
  const one = (p.options || []).length === 1 && p.options[0].values.length === 1 ? ' ' + String(p.options[0].values[0][0]).split(' · ')[0] : '';
  const auto = (productHeadline(p) + (contains(p.name, one.trim()) ? '' : one)).trim();
  const custom = (p.extra?.seo?.title || '').trim();
  const base = custom || auto, full = `${base} | ${store}`;
  return { title: full.length <= 70 ? full : clip(base, 70), auto: `${auto} | ${store}` };
}

/** Descrição automática: só o que está cadastrado e visível na página (configurações, cores, especificações). Sem preço. */
export function productDescription(p: any, catName: string, store = STORE_NAME_FALLBACK): { description: string; auto: string } {
  const head = productHeadline(p);
  const lead = `${contains(head, catName) || !catName ? '' : catName + ' '}${head}`.trim();
  const parts: string[] = [`${lead} na ${store}.`];
  const opt = (p.options || [])[0];
  if (opt && opt.values.length) {
    const vals = opt.values.map((v: [string, number]) => String(v[0]).split(' · ')[0]);
    parts.push(`${opt.label}: ${opt.values.length > 1 ? listPt(vals, 5).replace(/ e ([^,]+)$/, ' ou $1') : vals[0]}.`);
  }
  const named = (p.colors || []).map((c: any[]) => c[0]).filter(Boolean);
  if (named.length) parts.push(named.length > 1 ? `Cores ${listPt(named, 5)}.` : `Cor ${lowerFirst(named[0])}.`);
  const specs = (p.specs || []).filter((s: [string, string]) => s[1] && s[1].length <= 40 && !/^(estado|conserva|garantia|acess)/i.test(s[0])).slice(0, 2);
  for (const [k, v] of specs) parts.push(`${k}: ${v}.`);
  // A frase final (disponibilidade e canal de atendimento) sempre entra; os detalhes ocupam o espaço que sobra.
  const close = p.available === false ? 'Indisponível no momento; consulte pelo WhatsApp.' : 'Consulte condições e disponibilidade pelo WhatsApp.';
  let auto = clip(parts[0], 160 - close.length - 1);
  for (const x of parts.slice(1)) { if ((auto + ' ' + x + ' ' + close).length <= 160) auto += ' ' + x; }
  auto += ' ' + close;
  const custom = (p.extra?.seo?.description || '').trim();
  return { description: custom || auto, auto };
}

export function conditionUrl(cond: string): string | null {
  const c = norm(cond);
  if (!c) return null;
  if (/(recondicionad|refurb|reembalad)/.test(c)) return 'https://schema.org/RefurbishedCondition';
  if (/(seminov|usad|vitrine|open ?box)/.test(c)) return 'https://schema.org/UsedCondition';
  if (/(lacrad|novo|nova|zero)/.test(c)) return 'https://schema.org/NewCondition';
  return null;
}

/* ------------------------------------------------------------------ preço para dados estruturados */

export type PriceFacts = { kind: 'none'; reason: 'private' | 'conditional-label' | 'no-price' | 'sold-out' } | { kind: 'single'; price: number; validUntil: string | null } | { kind: 'range'; low: number; high: number; count: number };

/**
 * Preço publicável nos dados estruturados, calculado pelo motor central (finalPrice) sem forma de pagamento:
 * só ofertas sem condição entram. Se a loja rotula o preço base com uma forma de pagamento (ex.: "no Pix"),
 * esse valor não vale para todas as formas e NÃO é publicado.
 */
export function priceFacts(raw: any, ctx: { show: boolean; priceLabel: string; offers: (ActivePromo & { endsAt?: string | null })[]; legacy?: number }): PriceFacts {
  const p = decode(raw);
  if (!ctx.show || p.priceVisibility === 'consult') return { kind: 'none', reason: 'private' };
  if (!(p.priceCents > 0)) return { kind: 'none', reason: 'no-price' };
  if ((ctx.priceLabel || '').trim()) return { kind: 'none', reason: 'conditional-label' };
  const offers = ctx.offers.filter(o => !o.condition && o.items.some(i => i.productId === p.id));
  // Configurações disponíveis (sem as esgotadas); limita o produto cartesiano para não pesar.
  const choices = p.options.map((o: any) => o.values.map((_: unknown, i: number) => i).filter((i: number) => !(o.soldOut || []).includes(i)));
  if (choices.some((c: number[]) => !c.length)) return { kind: 'none', reason: 'sold-out' };
  let combos: number[][] = [[]];
  for (const c of choices) { combos = combos.flatMap(prev => c.map((i: number) => [...prev, i])); if (combos.length > 500) { combos = combos.slice(0, 500); } }
  const totals = combos.map(opts => finalPrice(p, opts, offers, ctx.legacy));
  const low = Math.min(...totals.map(t => t.total)), high = Math.max(...totals.map(t => t.total));
  if (low === high) {
    const win = totals.find(t => t.total === low)?.promo;
    const o = win ? ctx.offers.find(x => x.id === win.id) : null;
    return { kind: 'single', price: low, validUntil: o?.endsAt || null };
  }
  return { kind: 'range', low, high, count: combos.length };
}
const money = (c: number) => (c / 100).toFixed(2);

/* ------------------------------------------------------------------ JSON-LD */

export function mediaUrl(src: string, origin: string): string | null {
  if (!src) return null;
  if (/^\/api\/media\/[a-f0-9-]{36}$/i.test(src)) return origin + src;
  if (/^https:\/\//.test(src)) return src;
  return null;
}
/** Fotos do produto sem repetição (galeria + fotos de cor), com o mesmo critério da galeria da página. */
export function productImages(p: { gallery?: string[]; colors?: any[] }, origin: string): string[] {
  const out: string[] = [];
  for (const src of [...(p.gallery || []), ...(p.colors || []).map(c => c[2])]) { const u = mediaUrl(src, origin); if (u && !out.includes(u)) out.push(u); }
  return out;
}

export function organizationLd(origin: string, store: StoreInfo) {
  const org: any = { '@type': 'Organization', '@id': origin + '/#organizacao', name: store.name, url: origin + '/', logo: origin + '/icons/icon-512.png' };
  if (store.instagram) org.sameAs = [store.instagram];
  if (store.whatsapp) org.contactPoint = [{ '@type': 'ContactPoint', telephone: '+' + store.whatsapp, contactType: 'customer service', availableLanguage: 'pt-BR' }];
  if (store.email) org.email = store.email;
  if (store.cnpj) org.taxID = store.cnpj;
  const [city, region] = store.city.split(/\s+-\s+/);
  if (store.address) org.address = { '@type': 'PostalAddress', streetAddress: store.address, addressCountry: 'BR' };
  else if (city) org.address = { '@type': 'PostalAddress', addressLocality: city, ...(region ? { addressRegion: region } : {}), addressCountry: 'BR' };
  return org;
}
export function breadcrumbLd(items: { name: string; url: string }[]) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: x.url })) };
}
export function productLd(raw: any, ctx: { origin: string; store: StoreInfo; catName: string; description: string; facts: PriceFacts; url: string }) {
  const p = decode(raw), images = productImages(p, ctx.origin);
  const ld: any = { '@type': 'Product', '@id': ctx.url + '#produto', name: productHeadline(p), url: ctx.url, description: ctx.description };
  if (images.length) ld.image = images;
  if (p.brand) ld.brand = { '@type': 'Brand', name: p.brand };
  if (p.model) ld.model = p.model;
  if (ctx.catName) ld.category = ctx.catName;
  const cond = conditionUrl(p.cond); if (cond) ld.itemCondition = cond;
  const named = p.colors.map((c: any[]) => c[0]).filter(Boolean); if (named.length === 1) ld.color = named[0];
  const spec = p.specs.filter((s: [string, string]) => s[0] && s[1]).slice(0, 12);
  if (spec.length) ld.additionalProperty = spec.map(([k, v]: [string, string]) => ({ '@type': 'PropertyValue', name: k, value: v }));
  const f = ctx.facts, availability = p.available === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock';
  const seller = { '@id': ctx.origin + '/#organizacao' };
  if (f.kind === 'single') ld.offers = { '@type': 'Offer', url: ctx.url, priceCurrency: 'BRL', price: money(f.price), availability, itemCondition: cond || undefined, seller, ...(f.validUntil ? { priceValidUntil: f.validUntil.slice(0, 10) } : {}) };
  else if (f.kind === 'range') ld.offers = { '@type': 'AggregateOffer', url: ctx.url, priceCurrency: 'BRL', lowPrice: money(f.low), highPrice: money(f.high), offerCount: f.count, availability, seller };
  return ld;
}
export function graph(nodes: unknown[]) { return { '@context': 'https://schema.org', '@graph': nodes }; }
