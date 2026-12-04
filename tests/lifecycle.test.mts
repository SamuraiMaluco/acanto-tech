// Ciclo de vida dos produtos, topo híbrido e carrossel multimídia (esquemas e regras públicas).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const { commerceAdmin } = await import('../lib/commerce-admin');
const { loadCommerce, publicSettings, settingsSchema } = await import('../lib/commerce');
const { componentSchema, heroSchema, sectionSchema } = await import('../lib/site-schema');
const pages = await import('../lib/seo-pages');
const { forgetRemoved, removedProducts } = await import('../lib/product-lifecycle');
const { db } = await import('../lib/db');
const store = (db as any).__store;

const M = (n: number) => '/api/media/00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const prod = (id: string, over: any = {}) => ({ id, cat: 'iphone', name: id.toUpperCase(), cond: 'Seminovo', priceCents: 300000, colors: JSON.stringify([['Preto', '#222222', M(1)]]), options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: JSON.stringify([M(1)]), videoId: '', brand: 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date('2026-11-01'), archivedAt: null, extra: '{}', updatedAt: new Date('2026-11-20'), ...over });
const ok = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });
const fail = (status: number, message: string) => new Response(JSON.stringify({ error: message }), { status });
const audits: string[] = [];
async function admin(path: string, body: unknown) {
  const r = await commerceAdmin(path, 'POST', new Request('https://loja.test/api/' + path, { method: 'POST', body: JSON.stringify(body) }), ok, fail, async (a, ref) => { audits.push(a + ':' + ref); }) as Response;
  return { status: r.status, body: await r.json() as any };
}
const section = (id: string, components: unknown[], live = true) => { const data = JSON.stringify({ name: 'Espaço ' + id, slot: 'topo', components }); return { id, draft: data, live: live ? data : null, position: 0, hidden: false, archivedAt: null }; };

beforeEach(() => {
  audits.length = 0; delete process.env.SITE_URL;
  store.category = [{ id: 'iphone', name: 'iPhone', type: 'phone', short: null, parentId: null, position: 0 }];
  store.product = [prod('a'), prod('b'), prod('c'), prod('d', { published: false, publishedAt: null })];
  store.siteSetting = []; store.siteSection = []; store.promotion = []; store.contentBlock = []; store.favorite = []; store.media = [{ id: '00000000-0000-4000-8000-000000000001', kind: 'image', mime: 'image/webp', size: 10 }];
});

test('ocultar, mostrar, arquivar e restaurar preservam o cadastro e mudam a vitrine', async () => {
  store.product[0].extra = JSON.stringify({ discount: { enabled: true, mode: 'percent', value: 10, variants: [], condition: '', conditionLabel: '', name: '', startsAt: null, endsAt: '2026-01-01T00:00:00.000Z', show: { badge: true, strike: true, saved: false, countdown: false } } });
  const before = JSON.stringify({ ...store.product[0], published: 0, archivedAt: 0, updatedAt: 0, publishedAt: 0 });
  assert.equal((await admin('admin/products/lifecycle', { ids: ['a'], action: 'hide' })).status, 200);
  let c = await loadCommerce(); assert.ok(!c.products.some((p: any) => p.id === 'a'), 'oculto sai da loja');
  assert.equal((await admin('admin/products/lifecycle', { ids: ['a'], action: 'show' })).status, 200);
  c = await loadCommerce(); assert.ok(c.products.some((p: any) => p.id === 'a'), 'visível de novo');
  assert.equal((await admin('admin/products/lifecycle', { ids: ['a', 'b'], action: 'archive' })).body.count, 2);
  const a = store.product.find((p: any) => p.id === 'a');
  assert.ok(a.archivedAt instanceof Date); assert.equal(a.published, false);
  c = await loadCommerce(); assert.ok(!c.products.some((p: any) => p.id === 'a' || p.id === 'b'), 'arquivado sai da loja');
  assert.equal((await admin('admin/products/lifecycle', { ids: ['a'], action: 'show' })).status, 400, 'arquivado não volta para a loja sem restaurar');
  assert.equal((await admin('admin/products/bulk', { ids: ['a'], action: 'publish', value: true })).body.count ?? 0, 0, 'nem pela ação em massa antiga');
  assert.equal((await admin('admin/products/lifecycle', { ids: ['a'], action: 'restore' })).status, 200);
  assert.equal(a.archivedAt, null); assert.equal(a.published, false, 'restaurado volta oculto');
  assert.equal(JSON.stringify({ ...a, published: 0, archivedAt: 0, updatedAt: 0, publishedAt: 0 }), before, 'nada do cadastro mudou (desconto vencido continua vencido)');
  assert.deepEqual(audits.filter(x => x.startsWith('product.')).map(x => x.split(':')[0]), ['product.hide', 'product.show', 'product.archive', 'product.archive', 'product.restore']);
  assert.equal((await admin('admin/products/lifecycle', { ids: ['a'], action: 'apagar' })).status, 400);
  assert.equal((await admin('admin/products/lifecycle', { ids: ['nao-existe'], action: 'hide' })).status, 404);
});

test('arquivado some de busca, prateleiras, sitemap, página pública e compra', async () => {
  store.siteSection = [section('vitrine', [{ id: 'k1', type: 'products', productIds: ['a', 'b'], layout: 'shelf' }])];
  await admin('admin/products/lifecycle', { ids: ['a'], action: 'archive' });
  const { GET } = await import('../app/api/[...path]/route');
  const cat: any = await (await GET(new Request('https://loja.test/api/catalog'), { params: Promise.resolve({ path: ['catalog'] }) })).json();
  assert.deepEqual(cat.sections[0].components[0].productIds, ['b'], 'prateleira pública só com produtos públicos');
  assert.ok(!JSON.stringify(cat).includes('"A"') && !cat.products.some((p: any) => p.id === 'a'), 'arquivado não aparece no catálogo público (busca, favoritos, destaques)');
  assert.ok(!(await pages.sitemapEntries()).some(e => e.url.endsWith('/produtos/a')));
  assert.equal((await pages.productPage(new Request('https://loja.test/produtos/a'), 'a')).status, 404, 'arquivado: 404 sem indexação (pode voltar)');
});

test('exclusão: confirmação, só arquivados, dependências bloqueiam, mídia e histórico ficam, 410 ou 308', async () => {
  store.favorite = [{ userId: 'u1', productId: 'c', createdAt: new Date() }, { userId: 'u2', productId: 'b', createdAt: new Date() }];
  store.siteSection = [section('vitrine', [{ id: 'k1', type: 'products', productIds: ['a'], layout: 'shelf' }, { id: 'k2', type: 'featured', productId: 'b' }])];
  store.promotion = [{ id: 'promo', draft: JSON.stringify({ name: 'Black', items: [{ productId: 'b', mode: 'percent', value: 10, variants: [] }] }), live: null, position: 0, archivedAt: null }];
  store.siteSetting = [{ key: 'store.settings', value: JSON.stringify({ hero: { slides: [{ id: 's1', kind: 'product', ref: 'a' }] } }), updatedAt: new Date() }];
  await admin('admin/products/lifecycle', { ids: ['a', 'b', 'c'], action: 'archive' });

  assert.equal((await admin('admin/products/delete', { ids: ['c'] })).status, 400, 'sem a palavra de confirmação não exclui');
  assert.equal((await admin('admin/products/delete', { ids: ['d'], confirm: 'EXCLUIR' })).status, 400, 'não arquivado não exclui');
  const deps = (await admin('admin/products/dependencies', { ids: ['a', 'b', 'c'] })).body.dependencies;
  assert.deepEqual(deps.a.map((x: any) => x.what).sort(), ['produto escolhido na prateleira', 'produto escolhido na prateleira', 'slide do topo'].sort());
  assert.ok(deps.b.some((x: any) => x.what === 'produto em destaque') && deps.b.some((x: any) => x.where.includes('Promoção “Black”')));
  assert.deepEqual(deps.c, [{ where: 'Favoritos de clientes', what: '1 cliente salvou este produto; sai das listas deles', blocking: false }]);
  const blocked = await admin('admin/products/delete', { ids: ['a', 'c'], confirm: 'EXCLUIR' });
  assert.equal(blocked.status, 409); assert.ok(blocked.body.blocked.a && !blocked.body.blocked.c);
  assert.ok(store.product.some((p: any) => p.id === 'c'), 'nada é excluído quando um dos produtos está bloqueado');

  assert.equal((await admin('admin/products/delete', { ids: ['c'], confirm: 'EXCLUIR', replacement: 'd' })).status, 400, 'substituto precisa estar na loja');
  assert.equal((await admin('admin/products/delete', { ids: ['c'], confirm: 'EXCLUIR' })).status, 200);
  assert.ok(!store.product.some((p: any) => p.id === 'c'));
  assert.deepEqual(store.favorite.map((f: any) => f.productId), ['b'], 'favorito do excluído sai; os outros ficam');
  assert.equal(store.media.length, 1, 'mídia continua na biblioteca');
  assert.ok(audits.includes('product.delete:c'));
  const gone = await pages.productPage(new Request('https://loja.test/produtos/c'), 'c');
  assert.equal(gone.status, 410); assert.match(gone.headers.get('x-robots-tag') || '', /noindex/);

  store.product.push(prod('e'));
  await admin('admin/products/lifecycle', { ids: ['e'], action: 'archive' });
  assert.equal((await admin('admin/products/delete', { ids: ['e'], confirm: 'EXCLUIR', replacement: 'b' })).status, 400, 'substituto arquivado não serve');
  store.product.push(prod('f'));
  assert.equal((await admin('admin/products/delete', { ids: ['e'], confirm: 'EXCLUIR', replacement: 'f' })).status, 200);
  const moved = await pages.productPage(new Request('https://loja.test/produtos/e'), 'e');
  assert.equal(moved.status, 308); assert.match(moved.headers.get('location') || '', /\/produtos\/f$/);
  await forgetRemoved('c');
  assert.ok(!(await removedProducts()).some(x => x.id === 'c'), 'produto novo com o mesmo endereço cancela o registro');
});

test('topo: slides ocultos, fora do período e com destino que não é mais público ficam de fora', () => {
  const s = settingsSchema.parse({ hero: { slides: [
    { id: 'p1', kind: 'product', ref: 'a' }, { id: 'p2', kind: 'product', ref: 'arquivado' },
    { id: 'pr', kind: 'promotion', ref: 'vencida' }, { id: 'ct', kind: 'category', ref: 'iphone' }, { id: 'br', kind: 'brand', ref: 'Apple' },
    { id: 'im', kind: 'image', image: M(1), alt: 'Vitrine da loja' }, { id: 'hid', kind: 'image', image: M(1), alt: 'x', hidden: true },
    { id: 'fut', kind: 'custom', title: 'Natal', startsAt: '2027-12-01T00:00:00.000Z' },
    { id: 'vd', kind: 'video', video: { source: 'youtube', videoId: 'dQw4w9WgXcQ' } }
  ] } });
  const refs = { products: new Set(['a']), sections: new Set<string>(), promotions: new Set<string>(), cats: new Set(['iphone']), brands: new Set(['apple']) };
  assert.deepEqual(publicSettings(s, true, refs, Date.parse('2026-12-03')).hero.slides.map((x: any) => x.id), ['p1', 'ct', 'br', 'im', 'vd']);
  assert.deepEqual(settingsSchema.parse({}).hero, { autoFill: true, slides: [], autoplay: true, interval: 6, height: 'normal', dots: true }, 'sem configuração = topo de hoje');
  for (const [bad, why] of [[{ id: 'x', kind: 'product' }, 'produto sem destino'], [{ id: 'x', kind: 'image' }, 'foto sem imagem'], [{ id: 'x', kind: 'image', image: M(1) }, 'foto sem descrição'],
    [{ id: 'x', kind: 'video', video: { source: 'youtube', videoId: 'curto' } }, 'YouTube inválido'], [{ id: 'x', kind: 'custom', title: '<script>' , text: 'ok', button: { label: 'a', link: { kind: 'url', url: 'javascript:alert(1)' } } }, 'link arbitrário']] as const)
    assert.equal(heroSchema.safeParse({ slides: [bad] }).success, false, why);
});

test('carrossel multimídia: fotos e vídeos juntos; galerias antigas continuam válidas', () => {
  const old = componentSchema.parse({ id: 'g', type: 'gallery', images: [{ src: M(1), alt: 'a' }, { src: M(1), alt: 'b' }], layout: 'carousel' }) as any;
  assert.equal(old.images[0].kind, 'image'); assert.equal(old.perView, 'many', 'galeria antiga mantém o formato');
  const mixed = componentSchema.parse({ id: 'g', type: 'gallery', layout: 'carousel', perView: 'one', autoplay: true, interval: 5, images: [
    { kind: 'image', src: M(1), alt: 'Promo' }, { kind: 'video', source: 'youtube', videoId: 'dQw4w9WgXcQ', title: 'Apresentação' }, { kind: 'video', source: 'upload', src: M(1) }, { kind: 'video', source: 'vimeo', videoId: '76979871', hidden: true }] }) as any;
  assert.deepEqual(mixed.images.map((x: any) => x.kind), ['image', 'video', 'video', 'video']);
  assert.equal(componentSchema.safeParse({ id: 'g', type: 'gallery', images: [{ kind: 'video', source: 'youtube', videoId: 'x' }] }).success, false);
  assert.equal(componentSchema.safeParse({ id: 'g', type: 'gallery', images: [{ kind: 'image', src: M(1) }] }).success, false, 'foto sem descrição');
  assert.equal(componentSchema.safeParse({ id: 'g', type: 'gallery', images: [{ kind: 'image', src: '<img onerror=x>', alt: 'a' }] }).success, false, 'só mídia da loja');
  assert.equal(componentSchema.safeParse({ id: 'v', type: 'video', source: 'youtube', videoId: 'dQw4w9WgXcQ' }).success, true, 'vídeo não exige título');
  assert.equal(sectionSchema.safeParse({ name: 'x', components: [{ id: 'g', type: 'gallery', images: [] }] }).success, false, 'carrossel vazio não publica');
});
