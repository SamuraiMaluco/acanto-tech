// Páginas públicas rastreáveis (/, /produtos/<id>, /categorias/<id>, /marcas/<marca>), robots.txt e sitemap.
// Usam o MESMO index.html da loja como molde: o servidor preenche título, descrição, canônica, Open Graph,
// JSON-LD e o conteúdo essencial; o JavaScript da loja assume a página como sempre fez.
import fs from 'node:fs';
import path from 'node:path';
import { loadCommerce } from './commerce';
import { removedProducts } from './product-lifecycle';
import { removedCategories } from './category-lifecycle';
import { activeBlocks, offerPrice } from './content';
import { decode } from './catalog';
import { finalPrice } from './pricing';
import { siteOrigin, requestHost, indexing, canonicalRedirect, storeInfo, productTitle, productDescription, productHeadline, priceFacts, productLd, organizationLd, breadcrumbLd, graph, jsonLd, esc, slugify, norm, mediaUrl, productImages, type StoreInfo } from './seo';

type Commerce = Awaited<ReturnType<typeof loadCommerce>>;
type Cat = Commerce['cats'][number];
let template: string | null = null;
function shell(root = process.cwd()): string {
  if (template && process.env.NODE_ENV === 'production') return template;
  return (template = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'));
}

const brl = (c: number) => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR');
export const ID_RE = /^[a-z0-9-]{1,80}$/;

async function load() {
  const [c, blocks] = await Promise.all([loadCommerce(), activeBlocks()]);
  return { c, blocks, store: storeInfo(), origin: siteOrigin() };
}
function legacyOf(p: any, blocks: any[]) { const l = offerPrice(p.priceCents, p.id, blocks); return l < p.priceCents ? l : undefined; }
function catChain(cats: Cat[], id: string): Cat[] { const out: Cat[] = []; let c = cats.find(x => x.id === id); while (c && out.length < 4) { out.unshift(c); c = c.parentId ? cats.find(x => x.id === c!.parentId) : undefined; } return out; }
function inCat(c: Commerce, id: string) { const kids = new Set(c.cats.filter(x => x.parentId === id).map(x => x.id)); return c.products.filter((p: any) => p.cat === id || kids.has(p.cat)); }
/** Categorias e marcas com página: só as que têm produto publicado (nada de página vazia). */
export function listings(c: Commerce) {
  const cats = c.cats.filter(x => inCat(c, x.id).length > 0).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  const brands = new Map<string, { slug: string; name: string; count: number }>();
  for (const p of c.products as any[]) { const b = (p.brand || '').trim(), s = slugify(b); if (!s) continue; const x = brands.get(s); if (x) x.count++; else brands.set(s, { slug: s, name: b, count: 1 }); }
  return { cats, brands: [...brands.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}
/** Menor preço visível na página (o mesmo "A partir de" da vitrine). Só com preço público. */
function fromPrice(raw: any, c: Commerce, blocks: any[]): number | null {
  const p = decode(raw);
  if (!c.show || p.priceVisibility === 'consult' || !(p.priceCents > 0)) return null;
  const offers = c.offers.filter(o => !o.condition && o.items.some(i => i.productId === p.id));
  const min = p.options.map((o: any) => { let best = 0, bv = Infinity; o.values.forEach((v: [string, number], i: number) => { if (v[1] < bv) { bv = v[1]; best = i; } }); return best; });
  return finalPrice(p, min, offers, legacyOf(raw, blocks)).total;
}

type Head = { title: string; description: string; canonical: string; robots: boolean; image?: { url: string; alt: string } | null; ld: unknown; route?: string };
function render(h: Head, body: { home?: string; page?: string; bodyClass?: string }, store: StoreInfo, homeTitle: string): string {
  let html = shell();
  const meta = [
    `<link rel="canonical" href="${esc(h.canonical)}">`,
    h.robots ? '' : '<meta name="robots" content="noindex, follow">',
    `<meta property="og:site_name" content="${esc(store.name)}">`, '<meta property="og:locale" content="pt_BR">', '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${esc(h.title)}">`, `<meta property="og:description" content="${esc(h.description)}">`, `<meta property="og:url" content="${esc(h.canonical)}">`,
    // Sem foto própria (início, categorias, marcas), o compartilhamento usa o ícone da loja em cartão pequeno.
    h.image ? `<meta property="og:image" content="${esc(h.image.url)}"><meta property="og:image:alt" content="${esc(h.image.alt)}">`
      : `<meta property="og:image" content="${esc(new URL(h.canonical).origin + '/icons/icon-512.png')}"><meta property="og:image:width" content="512"><meta property="og:image:height" content="512"><meta property="og:image:alt" content="${esc(store.name)}">`,
    `<meta name="twitter:card" content="${h.image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="acanto-home-title" content="${esc(homeTitle)}">`,
    `<script type="application/ld+json">${jsonLd(h.ld)}</script>`
  ].filter(Boolean).join('\n');
  // Substituições com função: texto cadastrado com "$&", "$'"… não vira padrão especial do replace.
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(h.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(h.description)}">`)
    .replace('</head>', () => meta + '\n</head>');
  if (body.page !== undefined) html = html.replace('<div id="home">', '<div id="home" hidden>').replace('<div id="product" hidden></div>', () => `<div id="product">${body.page}</div>`);
  if (body.home) html = html.replace('<div id="product" hidden></div>', () => `<div id="product" hidden></div>${body.home}`);
  if (body.bodyClass) html = html.replace('<body>', `<body class="${body.bodyClass}">`);
  return html;
}
function respond(html: string, status: number, robots: boolean) {
  const headers: Record<string, string> = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' };
  if (!robots) headers['X-Robots-Tag'] = 'noindex, follow';
  return new Response(html, { status, headers });
}
function guard(req: Request) {
  const u = new URL(req.url), host = requestHost(req.headers);
  const to = canonicalRedirect(host, u.pathname, u.search);
  return { redirect: to ? Response.redirect(to, 308) : null, robots: indexing(host).allowed };
}
const homeTitleOf = (store: StoreInfo, c: Commerce) => `${store.name} | ${c.settings.headline ? c.settings.headline.replace(/[.!]+$/, '') : 'Tecnologia multimarcas'}`.slice(0, 70);

/* ------------------------------------------------------------------ blocos de HTML */

function productList(c: Commerce, list: any[], blocks: any[]) {
  return '<ul class="ssr-list">' + list.map(raw => {
    const p = decode(raw), price = fromPrice(raw, c, blocks);
    const img = mediaUrl(p.colors[0]?.[2] || p.gallery[0] || '', '');
    return `<li><a href="/produtos/${esc(p.id)}">${img ? `<img src="${esc(img)}" alt="${esc(productHeadline(p))}" loading="lazy" decoding="async" width="96" height="96">` : ''}<span><b>${esc(p.name)}</b><small>${esc([p.brand, p.cond].filter(Boolean).join(' · '))}${price !== null ? ' · a partir de ' + esc(brl(price)) : ''}${p.available === false ? ' · indisponível' : ''}</small></span></a></li>`;
  }).join('') + '</ul>';
}
function linkRow(label: string, items: { href: string; name: string }[]) {
  return items.length ? `<nav class="ssr-links" aria-label="${esc(label)}"><h2>${esc(label)}</h2><ul>${items.map(x => `<li><a href="${esc(x.href)}">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : '';
}

/* ------------------------------------------------------------------ páginas */

export async function homePage(req: Request): Promise<Response> {
  const g = guard(req); if (g.redirect) return g.redirect;
  const { c, blocks, store, origin } = await load();
  const { cats, brands } = listings(c);
  const title = homeTitleOf(store, c);
  const description = (c.settings.description || 'Tecnologia de várias marcas, lacrada e seminova, com nota fiscal, garantia e atendimento humano pelo WhatsApp.').slice(0, 160);
  const ld = graph([organizationLd(origin, store), { '@type': 'WebSite', '@id': origin + '/#site', name: store.name, url: origin + '/', inLanguage: 'pt-BR', publisher: { '@id': origin + '/#organizacao' } }]);
  // Links rastreáveis para o catálogo inteiro; o JavaScript troca esta lista pelos cartões da vitrine (mesmos produtos, mesmos links).
  const home = `<section class="wrap ssr" id="ssr-catalogo" aria-label="Catálogo"><h2>Produtos</h2>${productList(c, c.products as any[], blocks)}` +
    linkRow('Categorias', cats.filter(x => !x.parentId).map(x => ({ href: '/categorias/' + x.id, name: x.name }))) +
    linkRow('Marcas', brands.map(b => ({ href: '/marcas/' + b.slug, name: b.name }))) + '</section>';
  let html = render({ title, description, canonical: origin + '/', robots: g.robots, image: null, ld }, { home }, store, title);
  if (c.settings.headline) html = html.replace(/<h1 id="hero-title">[\s\S]*?<\/h1>/, () => `<h1 id="hero-title"><b>${esc(store.name)}.</b> ${esc(c.settings.headline)}</h1>`);
  if (c.settings.quickNav && c.settings.quickNav.enabled === false) html = html.replace('<nav class="quicknav" id="cats"', '<nav class="quicknav" id="cats" hidden');
  if (c.settings.description) html = html.replace(/<p class="hero-sub" id="hero-sub">[\s\S]*?<\/p>/, () => `<p class="hero-sub" id="hero-sub">${esc(c.settings.description)}</p>`);
  return respond(html, 200, g.robots);
}

function notFound(store: StoreInfo, origin: string, title: string, homeTitle: string, status = 404): Response {
  const page = `<div class="wrap pdp missing"><h1 id="pdp-title" tabindex="-1">${esc(title)}</h1><p class="muted">Ele pode ter saído do catálogo. Veja os produtos atuais ou pergunte pelo WhatsApp.</p><p class="cta"><a class="btn" href="/">Ver produtos</a></p></div>`;
  return respond(render({ title: `${title} | ${store.name}`, description: 'Página não encontrada.', canonical: origin + '/', robots: false, ld: graph([]) }, { page, bodyClass: 'on-page' }, store, homeTitle), status, false);
}

export async function productPage(req: Request, id: string): Promise<Response> {
  const g = guard(req); if (g.redirect) return g.redirect;
  if (!ID_RE.test(id)) { const low = id.toLowerCase(); if (low !== id && ID_RE.test(low)) return Response.redirect(new URL('/produtos/' + low, req.url).toString(), 308); }
  const { c, blocks, store, origin } = await load();
  const homeTitle = homeTitleOf(store, c);
  const raw = ID_RE.test(id) ? (c.products as any[]).find(p => p.id === id) : null;
  if (!raw) {
    // Excluído de vez: 410 (some do Google mais rápido que 404), ou 308 para o substituto que o dono escolheu.
    const gone = ID_RE.test(id) ? (await removedProducts()).find(x => x.id === id) : null;
    if (gone?.to && (c.products as any[]).some(p => p.id === gone.to)) return Response.redirect(origin + '/produtos/' + gone.to, 308);
    return notFound(store, origin, 'Este produto não está disponível.', homeTitle, gone ? 410 : 404);
  }
  const p = decode(raw), chain = catChain(c.cats, p.cat), cat = chain[chain.length - 1];
  const url = origin + '/produtos/' + p.id;
  const t = productTitle(p, store.name), d = productDescription(p, cat?.name || '', store.name);
  const facts = priceFacts(raw, { show: c.show, priceLabel: c.settings.priceLabel, offers: c.offers, legacy: legacyOf(raw, blocks) });
  const images = productImages(p, origin), head = productHeadline(p);
  const crumbs = [{ name: 'Início', url: origin + '/' }, ...chain.map(x => ({ name: x.name, url: origin + '/categorias/' + x.id })), { name: p.name, url }];
  const ld = graph([organizationLd(origin, store), breadcrumbLd(crumbs), productLd(raw, { origin, store, catName: cat?.name || '', description: d.description, facts, url })]);
  const price = fromPrice(raw, c, blocks), brandSlug = slugify(p.brand);
  const sub = p.available === false ? 'Indisponível no momento. Pergunte pelo WhatsApp quando chega a reposição.' : price === null ? 'Escolha a configuração e consulte o preço de hoje pelo WhatsApp.' : 'A partir de ' + brl(price);
  const named = p.colors.map((x: any[]) => x[0]).filter(Boolean);
  const photo = images[0] ? `<img src="${esc(images[0].replace(origin, ''))}" alt="${esc(head + (p.colors[0]?.[2] && p.colors[0][0] ? ' na cor ' + p.colors[0][0] : ''))}" fetchpriority="high" decoding="async">` : '';
  const sections = [
    named.length > 1 || (named.length === 1 && p.colors.length === 1) ? `<section><h2><b>Cor.</b> ${named.length > 1 ? 'Cores disponíveis.' : esc(named[0])}</h2>${named.length > 1 ? `<p>${esc(named.join(', '))}</p>` : ''}</section>` : '',
    ...p.options.map((o: any) => `<section><h2><b>${esc(o.label)}.</b> ${esc(o.ask)}</h2><ul class="ssr-opts">${o.values.map((v: [string, number], i: number) => `<li>${esc(v[0])}${(o.soldOut || []).includes(i) ? ' (esgotado)' : ''}</li>`).join('')}</ul></section>`),
    p.specs.length || p.brand || p.model ? `<section><h2><b>Ficha do produto.</b> Os detalhes.</h2><dl class="specs">${[...[['Marca', p.brand], ['Modelo', p.model]].filter(x => x[1] && !norm(p.name).includes(norm(x[1])) && !p.specs.some((s: [string, string]) => norm(s[0]) === norm(x[0]))), ...p.specs].filter((x: any) => x[1]).map((x: any) => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl></section>` : ''
  ].join('');
  const sibs = (c.products as any[]).filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 8);
  const page = `<div class="wrap pdp">` +
    `<nav class="crumbs" aria-label="Você está em"><a href="/">Início</a> › ${chain.map(x => `<a href="/categorias/${esc(x.id)}">${esc(x.name)}</a> › `).join('')}<span aria-current="page">${esc(p.name)}</span></nav>` +
    `<p class="tags">${p.brand ? (brandSlug ? `<a class="brand" href="/marcas/${esc(brandSlug)}">${esc(p.brand)}</a>` : `<span class="brand">${esc(p.brand)}</span>`) : ''}${p.cond ? `<span class="cond">${esc(p.cond)}</span>` : ''}</p>` +
    `<div class="pdp-head"><h1 id="pdp-title" tabindex="-1">${esc(p.name)}</h1></div><p class="muted">${esc(sub)}</p>` +
    `<div class="pgrid"><div class="gallery"><div class="stage">${photo}</div></div><div class="config">${sections}</div></div>` +
    (sibs.length ? `<div class="row related"><div class="row-head"><h3>Veja também</h3></div>${productList(c, sibs, blocks)}</div>` : '') + '</div>';
  const html = render({ title: t.title, description: d.description, canonical: url, robots: g.robots, image: images[0] ? { url: images[0], alt: head } : null, ld }, { page, bodyClass: 'on-product' }, store, homeTitle);
  return respond(html, 200, g.robots);
}

async function listingPage(req: Request, kind: 'categoria' | 'marca', slug: string): Promise<Response> {
  const g = guard(req); if (g.redirect) return g.redirect;
  const { c, blocks, store, origin } = await load();
  const homeTitle = homeTitleOf(store, c), { cats, brands } = listings(c);
  let name = '', list: any[] = [], crumbs: { name: string; url: string }[] = [{ name: 'Início', url: origin + '/' }], canonical = '', related: { href: string; name: string }[] = [], relLabel = '';
  if (kind === 'categoria') {
    const cat = ID_RE.test(slug) ? cats.find(x => x.id === slug) : null;
    if (!cat) {
      // Categoria excluída: 308 para a que recebeu os produtos (se tiver produto publicado) ou 410; nunca a página inicial.
      const gone = ID_RE.test(slug) ? (await removedCategories()).find(x => x.id === slug) : null;
      if (gone?.to && cats.some(x => x.id === gone.to)) return Response.redirect(origin + '/categorias/' + gone.to, 308);
      return notFound(store, origin, 'Esta categoria não está disponível.', homeTitle, gone ? 410 : 404);
    }
    name = cat.name; list = inCat(c, cat.id); canonical = origin + '/categorias/' + cat.id;
    crumbs = crumbs.concat(catChain(c.cats, cat.id).map(x => ({ name: x.name, url: origin + '/categorias/' + x.id })));
    const bs = [...new Set(list.map(p => (p.brand || '').trim()).filter(Boolean))];
    related = brands.filter(b => bs.some(x => slugify(x) === b.slug)).map(b => ({ href: '/marcas/' + b.slug, name: b.name })); relLabel = 'Marcas nesta categoria';
  } else {
    const b = brands.find(x => x.slug === slug);
    if (!b) return notFound(store, origin, 'Esta marca não está disponível.', homeTitle);
    name = b.name; list = (c.products as any[]).filter(p => slugify(p.brand || '') === b.slug); canonical = origin + '/marcas/' + b.slug;
    crumbs.push({ name: b.name, url: canonical });
    const cs = new Set(list.map(p => p.cat));
    related = cats.filter(x => cs.has(x.id)).map(x => ({ href: '/categorias/' + x.id, name: x.name })); relLabel = 'Categorias desta marca';
  }
  const heading = kind === 'marca' ? `Produtos ${name}` : name;
  const conds = [...new Set(list.map(p => (p.cond || '').trim()).filter(Boolean))].map(x => x.toLowerCase());
  const others = kind === 'categoria' ? [...new Set(list.map(p => (p.brand || '').trim()).filter(Boolean))] : [...new Set(list.map(p => c.cats.find(x => x.id === p.cat)?.name || '').filter(Boolean))];
  const join = (xs: string[]) => xs.length <= 1 ? xs.join('') : xs.slice(0, 3).slice(0, -1).join(', ') + ' e ' + xs.slice(0, 3)[Math.min(xs.length, 3) - 1];
  const description = `${heading} na ${store.name}: ${list.length} ${list.length === 1 ? 'produto' : 'produtos'}${others.length ? (kind === 'categoria' ? ' de ' + join(others) : ' em ' + join(others).toLowerCase()) : ''}${conds.length ? ', ' + join(conds) : ''}. Consulte condições e disponibilidade pelo WhatsApp.`.slice(0, 160);
  const title = `${heading} | ${store.name}`;
  const firstImg = list.map(p => productImages(decode(p), origin)[0]).find(Boolean);
  const ld = graph([organizationLd(origin, store), breadcrumbLd(crumbs), { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: heading, isPartOf: { '@id': origin + '/#site' } }]);
  const page = `<div class="wrap explore"><nav class="crumbs" aria-label="Você está em">${crumbs.slice(0, -1).map(x => `<a href="${esc(x.url.replace(origin, '') || '/')}">${esc(x.name)}</a> › `).join('')}<span aria-current="page">${esc(name)}</span></nav>` +
    `<h1 id="pdp-title" tabindex="-1">${esc(heading)}</h1><p class="muted">${esc(description)}</p>${productList(c, list, blocks)}${linkRow(relLabel, related)}</div>`;
  return respond(render({ title, description, canonical, robots: g.robots, image: firstImg ? { url: firstImg, alt: heading } : null, ld }, { page, bodyClass: 'on-page' }, store, homeTitle), 200, g.robots);
}
export const categoryPage = (req: Request, slug: string) => listingPage(req, 'categoria', slug);
export const brandPage = (req: Request, slug: string) => listingPage(req, 'marca', slug);

/* ------------------------------------------------------------------ robots e sitemap */

export function robotsTxt(host: string): string {
  const origin = siteOrigin();
  if (!indexing(host).allowed) return 'User-agent: *\nDisallow: /\n';
  return ['User-agent: *', 'Allow: /', 'Allow: /api/media/', 'Allow: /api/catalog', 'Disallow: /api/', 'Disallow: /admin', 'Disallow: /admin.html', 'Disallow: /preview.html', 'Disallow: /reset.html', '', `Sitemap: ${origin}/sitemap.xml`, ''].join('\n');
}
export type SitemapEntry = { url: string; lastModified?: Date; images?: string[] };
export async function sitemapEntries(): Promise<SitemapEntry[]> {
  const c = await loadCommerce(), origin = siteOrigin(), { cats, brands } = listings(c);
  return [
    { url: origin + '/' },
    ...(c.products as any[]).map(p => ({ url: origin + '/produtos/' + p.id, ...(p.updatedAt ? { lastModified: new Date(p.updatedAt) } : {}), images: productImages(decode(p), origin).slice(0, 10) })),
    ...cats.map(x => ({ url: origin + '/categorias/' + x.id })),
    ...brands.map(b => ({ url: origin + '/marcas/' + b.slug })),
    { url: origin + '/trocas.html' }, { url: origin + '/privacidade' }
  ];
}
export { norm };
