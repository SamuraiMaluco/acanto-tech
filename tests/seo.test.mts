// SEO dinâmico: metadados, JSON-LD, privacidade de preços, páginas, sitemap, robots e domínio canônico.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.BETTER_AUTH_URL = 'https://acanto-tech-production.up.railway.app'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const seo = await import('../lib/seo');
const pages = await import('../lib/seo-pages');
const commerce = await import('../lib/commerce');
const { commerceAdmin } = await import('../lib/commerce-admin');
const { db } = await import('../lib/db');
const store = (db as any).__store;

const M = (n: number) => '/api/media/00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const row = (id: string, over: any = {}, extra: any = {}) => ({ id, cat: 'iphone', name: 'iPhone 15', cond: 'Seminovo', priceCents: 400000, colors: JSON.stringify([['Preto', '#222222', M(1)], ['Rosa', '#f2c9d3']]), options: JSON.stringify([{ label: 'Armazenamento', ask: 'Quanto espaço?', values: [['128 GB', 0], ['256 GB', 50000]] }]), specs: JSON.stringify([['Tela', '6,1 polegadas'], ['Saúde da bateria', '91%']]), lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: JSON.stringify([M(2), M(1)]), videoId: '', brand: 'Apple', model: '', sku: 'INTERNO-9', priceVisibility: 'inherit', publishedAt: new Date('2026-11-01T12:00:00Z'), extra: JSON.stringify(extra), updatedAt: new Date('2026-11-28T10:00:00Z'), ...over });
const settings = (s: any) => [{ key: 'store.settings', value: JSON.stringify(s), updatedAt: new Date() }];
const get = (fn: (r: Request, s: string) => Promise<Response>, url: string, host = new URL(url).host) => fn(new Request(url, { headers: { host } }), decodeURIComponent(new URL(url).pathname.split('/').pop() || ''));
const ld = (html: string) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
const node = (g: any, type: string) => g['@graph'].find((x: any) => x['@type'] === type);

beforeEach(() => {
  delete process.env.SITE_URL;
  store.category = [{ id: 'iphone', name: 'iPhone', type: 'phone', short: null, parentId: null, position: 0 }, { id: 'notebooks', name: 'Notebooks', type: 'laptop', short: null, parentId: null, position: 1 }, { id: 'monitores', name: 'Monitores', type: 'monitor', short: null, parentId: null, position: 2 }, { id: 'vazia', name: 'Vazia', type: 'other', short: null, parentId: null, position: 3 }];
  store.product = [
    row('iphone-15'),
    row('ideapad-5', { cat: 'notebooks', name: 'IdeaPad 5', brand: 'Lenovo', cond: 'Lacrado', colors: JSON.stringify([['Cinza', '#555555']]), options: JSON.stringify([{ label: 'Memória RAM', ask: 'Quanto de memória?', values: [['16 GB', 0]] }]), specs: JSON.stringify([['SSD', '512 GB']]), gallery: '[]' }),
    row('odyssey-g5', { cat: 'monitores', name: 'Monitor Odyssey G5 27"', brand: 'Samsung', cond: 'Novo', colors: JSON.stringify([['', '#111111']]), options: '[]', specs: JSON.stringify([['Taxa de atualização', '144 Hz']]), gallery: '[]' }),
    row('rascunho-secreto', { name: 'Produto em rascunho', published: false })
  ];
  store.siteSetting = settings({ prices: 'public', priceLabel: '' }); store.siteSection = []; store.promotion = []; store.contentBlock = [];
});

test('títulos e descrições automáticos usam só dados cadastrados, sem preço, e mudam por produto', () => {
  const ip = commerce.loadCommerce, decode = (r: any) => r;
  void ip; void decode;
  const iphone = { name: 'iPhone 15', brand: 'Apple', cond: 'Seminovo', options: [{ label: 'Armazenamento', values: [['128 GB', 0], ['256 GB', 1]] }], colors: [['Preto'], ['Rosa']], specs: [['Tela', '6,1 polegadas']], available: true, extra: {} };
  assert.equal(seo.productTitle(iphone).title, 'Apple iPhone 15 Seminovo | Acanto Tech');
  const d = seo.productDescription(iphone, 'iPhone').description;
  assert.match(d, /^Apple iPhone 15 Seminovo na Acanto Tech\. Armazenamento: 128 GB ou 256 GB\. Cores Preto e Rosa\..*Consulte condições e disponibilidade pelo WhatsApp\.$/);
  assert.ok(d.length <= 160 && !/R\$/.test(d), d);
  const nb = { name: 'IdeaPad 5', brand: 'Lenovo', cond: 'Lacrado', options: [{ label: 'Memória RAM', values: [['16 GB', 0]] }], colors: [['Cinza']], specs: [['SSD', '512 GB']], extra: {} };
  assert.equal(seo.productTitle(nb).title, 'Lenovo IdeaPad 5 Lacrado 16 GB | Acanto Tech', 'marca entra quando o nome não a traz; configuração única entra no título');
  assert.match(seo.productDescription(nb, 'Notebooks').description, /^Notebooks Lenovo IdeaPad 5 Lacrado na Acanto Tech\. Memória RAM: 16 GB\. Cor cinza\. SSD: 512 GB\./);
  assert.notEqual(seo.productTitle(iphone).title, seo.productTitle(nb).title);
  const long = { ...iphone, name: 'Produto com um nome muito comprido que passa do limite recomendado para títulos de busca' };
  assert.ok(seo.productTitle(long).title.length <= 70);
  assert.match(seo.productDescription({ ...iphone, available: false }, 'iPhone').description, /Indisponível no momento/);
});

test('personalização opcional substitui o automático; vazio restaura o automático', () => {
  const p = { name: 'iPhone 15', brand: 'Apple', cond: 'Seminovo', options: [], colors: [], specs: [], extra: { seo: { title: 'iPhone 15 seminovo revisado', description: 'Descrição escrita pelo dono.' } } };
  assert.equal(seo.productTitle(p).title, 'iPhone 15 seminovo revisado | Acanto Tech');
  assert.equal(seo.productDescription(p, '').description, 'Descrição escrita pelo dono.');
  p.extra.seo = { title: '', description: '' };
  assert.equal(seo.productTitle(p).title, 'Apple iPhone 15 Seminovo | Acanto Tech');
  assert.ok(seo.productDescription(p, '').description.startsWith('Apple iPhone 15 Seminovo na Acanto Tech.'));
});

test('condição vira itemCondition só quando é clara', () => {
  assert.equal(seo.conditionUrl('Seminovo'), 'https://schema.org/UsedCondition');
  assert.equal(seo.conditionUrl('Lacrado'), 'https://schema.org/NewCondition');
  assert.equal(seo.conditionUrl('Recondicionado'), 'https://schema.org/RefurbishedCondition');
  assert.equal(seo.conditionUrl('Edição especial'), null);
});

test('preço nos dados estruturados: motor central, sem condicionais, sem privados, sem rótulo de pagamento', () => {
  const r = row('a');
  const base = { show: true, priceLabel: '', offers: [] as any[] };
  assert.deepEqual(seo.priceFacts(r, base), { kind: 'range', low: 400000, high: 450000, count: 2 }, 'variantes de preço diferente: faixa (AggregateOffer)');
  assert.deepEqual(seo.priceFacts(r, { ...base, show: false }), { kind: 'none', reason: 'private' }, 'preço privado na loja');
  assert.deepEqual(seo.priceFacts(row('a', { priceVisibility: 'consult' }), base), { kind: 'none', reason: 'private' }, 'produto "consultar preço"');
  assert.deepEqual(seo.priceFacts(row('a', { priceCents: 0 }), base), { kind: 'none', reason: 'no-price' });
  assert.deepEqual(seo.priceFacts(r, { ...base, priceLabel: 'no Pix' }), { kind: 'none', reason: 'conditional-label' }, 'preço rotulado "no Pix" não vale para todas as formas');
  const pix = { id: 'produto-a', name: 'Oferta', badge: '', startsAt: null, endsAt: null, condition: 'pix', items: [{ productId: 'a', mode: 'percent', value: 10, variants: [] }] };
  assert.deepEqual(seo.priceFacts(r, { ...base, offers: [pix] }), { kind: 'range', low: 400000, high: 450000, count: 2 }, 'desconto só no Pix não entra');
  const camp = { ...pix, id: 'camp', condition: '', endsAt: '2026-12-20T03:00:00.000Z' };
  const one = row('a', { options: '[]' });
  assert.deepEqual(seo.priceFacts(one, { ...base, offers: [camp] }), { kind: 'single', price: 360000, validUntil: '2026-12-20T03:00:00.000Z' }, 'oferta sem condição ativa: preço com vigência');
  const sold = row('a', { options: JSON.stringify([{ label: 'Armazenamento', ask: 'x', values: [['128 GB', 0], ['256 GB', 50000]], soldOut: [0] }]) });
  assert.deepEqual(seo.priceFacts(sold, base), { kind: 'single', price: 450000, validUntil: null }, 'configuração esgotada fica fora');
});

test('oferta expirada não entra (buildOffers já a descarta pela vigência)', () => {
  const s = commerce.settingsSchema.parse({});
  const p = row('a', { options: '[]' }, { discount: { enabled: true, mode: 'percent', value: 20, variants: [], condition: '', conditionLabel: '', name: '', startsAt: null, endsAt: '2026-01-01T00:00:00.000Z', show: { badge: true, strike: true, saved: false, countdown: false } } });
  const offers = commerce.buildOffers({ products: [p], sections: [], promos: [], settings: s, cats: [], now: Date.parse('2026-12-01T12:00:00Z') });
  assert.deepEqual(seo.priceFacts(p, { show: true, priceLabel: '', offers }), { kind: 'single', price: 400000, validUntil: null });
});

test('página de produto: HTML do servidor, canônica, Open Graph, JSON-LD com Product e BreadcrumbList', async () => {
  process.env.SITE_URL = 'https://acantotech.com';
  const res = await get(pages.productPage, 'https://acantotech.com/produtos/iphone-15?utm_source=x');
  assert.equal(res.status, 200); assert.equal(res.headers.get('x-robots-tag'), null);
  const html = await res.text();
  assert.match(html, /<title>Apple iPhone 15 Seminovo \| Acanto Tech<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/acantotech\.com\/produtos\/iphone-15">/, 'canônica sem parâmetros');
  assert.match(html, /<meta property="og:image" content="https:\/\/acantotech\.com\/api\/media\/00000000-0000-4000-8000-000000000002">/);
  assert.match(html, /<h1 id="pdp-title" tabindex="-1">iPhone 15<\/h1>/);
  assert.match(html, /<div id="home" hidden>/); assert.doesNotMatch(html, /<div id="product" hidden>/);
  assert.match(html, /href="\/categorias\/iphone"/); assert.match(html, /href="\/marcas\/apple"/);
  assert.doesNotMatch(html, /name="robots"/);
  const g = ld(html), p = node(g, 'Product');
  assert.equal(p.name, "Apple iPhone 15 Seminovo"); assert.equal(p.brand.name, 'Apple'); assert.equal(p.itemCondition, 'https://schema.org/UsedCondition');
  assert.deepEqual(p.image, ['https://acantotech.com' + M(2), 'https://acantotech.com' + M(1)], 'fotos sem repetição');
  assert.equal(p.sku, undefined, 'código interno não é publicado'); assert.equal(p.gtin, undefined); assert.equal(p.aggregateRating, undefined); assert.equal(p.review, undefined);
  assert.deepEqual({ t: p.offers['@type'], low: p.offers.lowPrice, high: p.offers.highPrice, cur: p.offers.priceCurrency, av: p.offers.availability }, { t: 'AggregateOffer', low: '4000.00', high: '4500.00', cur: 'BRL', av: 'https://schema.org/InStock' });
  assert.deepEqual(node(g, 'BreadcrumbList').itemListElement.map((x: any) => x.name), ['Início', 'iPhone', 'iPhone 15']);
  assert.equal(node(g, 'Organization').address.addressLocality, 'Rio de Janeiro');
  assert.equal(node(g, 'Organization').address.streetAddress, undefined, 'sem endereço inventado');
});

test('preço privado não sai em lugar nenhum da página (HTML, meta, Open Graph, JSON-LD)', async () => {
  store.siteSetting = settings({ prices: 'private', priceLabel: '' });
  const html = await (await get(pages.productPage, 'https://x.test/produtos/iphone-15')).text();
  assert.doesNotMatch(html, /R\$|4\.000|4\.500|"price"|lowPrice|highPrice|"offers"/);
  assert.match(html, /consulte o preço de hoje pelo WhatsApp/);
  const home = await (await get(pages.homePage, 'https://x.test/')).text();
  assert.doesNotMatch(home, /R\$|"price"/);
  store.siteSetting = settings({ prices: 'public', priceLabel: '' });
  store.product[0] = row('iphone-15', { priceVisibility: 'consult' });
  assert.doesNotMatch(await (await get(pages.productPage, 'https://x.test/produtos/iphone-15')).text(), /R\$|"price"|lowPrice/);
});

test('preço rotulado "no Pix" aparece na página como na loja, mas não vira oferta nos dados estruturados', async () => {
  store.siteSetting = settings({ prices: 'public', priceLabel: 'no Pix' });
  const html = await (await get(pages.productPage, 'https://x.test/produtos/iphone-15')).text();
  assert.match(html, /A partir de R\$ 4\.000/);
  assert.equal(node(ld(html), 'Product').offers, undefined);
});

test('rascunho, removido e inexistente: 404 sem indexação; endereço em maiúsculas vai para o canônico', async () => {
  for (const id of ['rascunho-secreto', 'nao-existe']) {
    const r = await get(pages.productPage, 'https://x.test/produtos/' + id);
    assert.equal(r.status, 404); assert.match(r.headers.get('x-robots-tag') || '', /noindex/);
    const h = await r.text(); assert.match(h, /name="robots" content="noindex/); assert.doesNotMatch(h, /Produto em rascunho/);
  }
  const r = await get(pages.productPage, 'https://x.test/produtos/IPHONE-15');
  assert.equal(r.status, 308); assert.equal(r.headers.get('location'), 'https://x.test/produtos/iphone-15');
});

test('categorias e marcas: páginas só com produtos reais, metadados próprios, nova marca e nova categoria entram sozinhas', async () => {
  process.env.SITE_URL = 'https://acantotech.com';
  const cat = await (await get(pages.categoryPage, 'https://acantotech.com/categorias/notebooks')).text();
  assert.match(cat, /<title>Notebooks \| Acanto Tech<\/title>/); assert.match(cat, /href="\/produtos\/ideapad-5"/); assert.match(cat, /href="\/marcas\/lenovo"/);
  assert.match(cat, /<link rel="canonical" href="https:\/\/acantotech\.com\/categorias\/notebooks">/);
  assert.equal((await get(pages.categoryPage, 'https://acantotech.com/categorias/vazia')).status, 404, 'categoria vazia não vira página');
  const brand = await (await get(pages.brandPage, 'https://acantotech.com/marcas/samsung')).text();
  assert.match(brand, /<title>Produtos Samsung \| Acanto Tech<\/title>/); assert.match(brand, /Monitor Odyssey G5 27&quot;/);
  store.category.push({ id: 'consoles', name: 'Consoles e games', type: 'console', short: null, parentId: null, position: 4 });
  store.product.push(row('ps5-slim', { cat: 'consoles', name: 'PlayStation 5 Slim', brand: 'Sony', cond: 'Novo', options: '[]', colors: JSON.stringify([['', '#ffffff']]), gallery: '[]' }));
  assert.equal((await get(pages.categoryPage, 'https://acantotech.com/categorias/consoles')).status, 200);
  assert.match(await (await get(pages.brandPage, 'https://acantotech.com/marcas/sony')).text(), /<title>Produtos Sony \| Acanto Tech<\/title>/);
  const urls = (await pages.sitemapEntries()).map(e => e.url);
  assert.ok(urls.includes('https://acantotech.com/categorias/consoles') && urls.includes('https://acantotech.com/marcas/sony'));
});

test('sitemap: só páginas públicas e canônicas, lastModified real, fotos dos produtos', async () => {
  process.env.SITE_URL = 'https://acantotech.com';
  const e = await pages.sitemapEntries(), urls = e.map(x => x.url);
  assert.ok(urls.every(u => u.startsWith('https://acantotech.com/')), 'nada do domínio Railway');
  assert.ok(!urls.some(u => /rascunho|admin|preview|api\/|reset|explorar|\?/.test(u)), urls.join('\n'));
  assert.ok(!urls.includes('https://acantotech.com/categorias/vazia'));
  assert.equal(new Set(urls).size, urls.length, 'sem duplicadas');
  const ip = e.find(x => x.url.endsWith('/produtos/iphone-15'))!;
  assert.equal(ip.lastModified?.toISOString(), '2026-11-28T10:00:00.000Z');
  assert.deepEqual(ip.images, ['https://acantotech.com' + M(2), 'https://acantotech.com' + M(1)]);
  assert.equal(e.find(x => x.url === 'https://acantotech.com/')!.lastModified, undefined, 'sem data artificial');
});

test('robots e indexação: só o domínio comercial configurado é liberado', async () => {
  assert.equal(pages.robotsTxt('acanto-tech-production.up.railway.app'), 'User-agent: *\nDisallow: /\n', 'sem SITE_URL: nada indexa');
  const noSite = await get(pages.productPage, 'https://acanto-tech-production.up.railway.app/produtos/iphone-15');
  assert.equal(noSite.status, 200); assert.match(noSite.headers.get('x-robots-tag') || '', /noindex/);
  assert.match(await noSite.text(), /<link rel="canonical" href="https:\/\/acanto-tech-production\.up\.railway\.app\/produtos\/iphone-15">/);
  process.env.SITE_URL = 'https://acantotech.com';
  const ok = pages.robotsTxt('acantotech.com');
  assert.match(ok, /Allow: \/\n/); assert.match(ok, /Disallow: \/admin\n/); assert.match(ok, /Disallow: \/api\/\n/); assert.match(ok, /Allow: \/api\/media\//); assert.match(ok, /Sitemap: https:\/\/acantotech\.com\/sitemap\.xml/);
  assert.equal(pages.robotsTxt('localhost:3000'), 'User-agent: *\nDisallow: /\n', 'desenvolvimento fica fora');
  const r = await get(pages.productPage, 'https://acanto-tech-production.up.railway.app/produtos/iphone-15?x=1');
  assert.equal(r.status, 308, 'domínio do Railway vai para o domínio comercial'); assert.equal(r.headers.get('location'), 'https://acantotech.com/produtos/iphone-15?x=1');
  assert.equal(seo.canonicalRedirect('localhost:3000', '/', ''), null);
  process.env.SITE_URL = 'http://acantotech.com';
  assert.equal(seo.indexing('acantotech.com').allowed, false, 'sem https não libera');
});

test('página inicial: Organization e WebSite reais, links rastreáveis para produtos, categorias e marcas', async () => {
  process.env.SITE_URL = 'https://acantotech.com';
  store.siteSetting = settings({ prices: 'public', priceLabel: '', headline: 'Tecnologia de várias marcas.', description: 'Lacrados e seminovos com nota fiscal.' });
  const html = await (await get(pages.homePage, 'https://acantotech.com/')).text();
  assert.match(html, /<link rel="canonical" href="https:\/\/acantotech\.com\/">/);
  assert.match(html, /<h1 id="hero-title"><b>Acanto Tech\.<\/b> Tecnologia de várias marcas\.<\/h1>/);
  assert.match(html, /<meta name="description" content="Lacrados e seminovos com nota fiscal\.">/);
  for (const href of ['/produtos/iphone-15', '/produtos/ideapad-5', '/categorias/iphone', '/marcas/lenovo']) assert.ok(html.includes(`href="${href}"`), href);
  assert.doesNotMatch(html, /rascunho-secreto/);
  const g = ld(html);
  assert.equal(node(g, 'WebSite').url, 'https://acantotech.com/');
  assert.deepEqual(node(g, 'Organization').sameAs, ['https://www.instagram.com/acantotechrj/']);
  assert.equal(node(g, 'Organization').contactPoint[0].telephone, '+5521991685763');
});

test('texto cadastrado não quebra o HTML nem o JSON-LD', async () => {
  store.product[0] = row('iphone-15', { name: 'iPhone </script><script>alert(1)</script> "15"' });
  const html = await (await get(pages.productPage, 'https://x.test/produtos/iphone-15')).text();
  assert.doesNotMatch(html, /<script>alert/);
  assert.equal(node(ld(html), 'Product').name.includes('</script>'), true, 'JSON-LD continua íntegro e legível');
  store.product[0] = row('iphone-15', { name: "Promo $& $' $` 15" });
  const h2 = await (await get(pages.productPage, 'https://x.test/produtos/iphone-15')).text();
  assert.match(h2, /<title>Apple Promo \$&amp; \$&#39; \$` 15 Seminovo \| Acanto Tech<\/title>/);
  assert.equal((h2.match(/<\/html>/g) || []).length, 1, 'documento não é duplicado por "$\'"');
});

test('prévia "Visibilidade no Google" no painel usa o mesmo gerador', async () => {
  process.env.SITE_URL = 'https://acantotech.com';
  const ok = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });
  const fail = (status: number, message: string) => new Response(JSON.stringify({ error: message }), { status });
  const req = (product: any) => new Request('https://acantotech.com/api/admin/seo/preview', { method: 'POST', body: JSON.stringify({ product }) });
  const r: any = await (await commerceAdmin('admin/seo/preview', 'POST', req({ id: 'iphone-15', cat: 'iphone', name: 'iPhone 15', brand: 'Apple', cond: 'Seminovo', options: [{ label: 'Armazenamento', values: [['128 GB', 0]] }], colors: [['Preto']], specs: [] }), ok, fail, async () => {}) as Response).json();
  assert.equal(r.title, 'Apple iPhone 15 Seminovo 128 GB | Acanto Tech'); assert.equal(r.url, 'https://acantotech.com/produtos/iphone-15'); assert.equal(r.siteConfigured, true);
  const c: any = await (await commerceAdmin('admin/seo/preview', 'POST', req({ name: 'iPhone 15', seoTitle: 'Meu título', seoDescription: 'Minha descrição' }), ok, fail, async () => {}) as Response).json();
  assert.equal(c.title, 'Meu título | Acanto Tech'); assert.equal(c.description, 'Minha descrição'); assert.match(c.autoTitle, /^iPhone 15/);
  delete process.env.SITE_URL;
  const n: any = await (await commerceAdmin('admin/seo/preview', 'POST', req({ name: 'X' }), ok, fail, async () => {}) as Response).json();
  assert.equal(n.siteConfigured, false);
});

test('ícone do site: compartilhamento das páginas sem foto própria e logo da organização', async () => {
  process.env.SITE_URL = 'https://acantotech.com';
  const home = await (await get(pages.homePage, 'https://acantotech.com/')).text();
  assert.match(home, /<meta property="og:image" content="https:\/\/acantotech\.com\/icons\/icon-512\.png"><meta property="og:image:width" content="512">/);
  assert.match(home, /<meta name="twitter:card" content="summary">/, 'ícone em cartão pequeno, não em destaque');
  assert.match(home, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"/); assert.match(home, /<link rel="manifest" href="\/site\.webmanifest">/);
  assert.equal(node(ld(home), 'Organization').logo, 'https://acantotech.com/icons/icon-512.png');
  const prod = await (await get(pages.productPage, 'https://acantotech.com/produtos/iphone-15')).text();
  assert.doesNotMatch(prod, /icon-512\.png" ?><meta property="og:image:width"/, 'produto continua com a própria foto');
});
