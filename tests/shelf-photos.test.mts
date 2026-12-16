// Fotos por prateleira: escolha validada no servidor, versão sem fundo só a partir da remoção de fundo,
// nada copiado nem alterado no produto, e a loja pública recebe só o necessário.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const { GET } = await import('../app/api/[...path]/route');
const { db } = await import('../lib/db');
const { componentSchema, catalogLookSchema, shelfPhotoSchema, references } = await import('../lib/site-schema');
const { cutoutMap, cutoutsOf } = await import('../lib/product-photos');
const store = (db as any).__store;
const call = (path: string) => GET(new Request('https://loja.test/api/' + path), { params: Promise.resolve({ path: path.split('/') }) });

const u = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const M = (n: number) => '/api/media/' + u(n);
const base = { span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null };
const shelf = (photo: unknown) => ({ ...base, type: 'products', id: 'c1', title: 'Vitrine', productIds: ['iphone-18', 'iphone-17'], photo });

before(() => {
  for (const m of ['category', 'product', 'media', 'siteSection', 'promotion', 'siteSetting', 'contentBlock']) void (db as any)[m];
  for (const k of Object.keys(store)) store[k].length = 0;
  store.category.push({ id: 'iphone', name: 'iPhone', type: 'phone' });
  const prod = (id: string, colors: string, gallery: string, position: number) => ({ id, cat: 'iphone', name: id, cond: 'Lacrado', priceCents: 100000, colors, options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position, badge: '', gallery, videoId: '', archivedAt: null, publishedAt: new Date() });
  store.product.push(
    prod('iphone-18', JSON.stringify([['Preto', '#111111', M(1)], ['Azul', '#2233aa', M(2)]]), JSON.stringify([M(3)]), 0),
    prod('iphone-17', JSON.stringify([['Preto', '#111111']]), JSON.stringify([M(5)]), 1));
  const t = (s: number) => new Date(Date.UTC(2026, 11, s));
  store.media.push(
    { id: u(1), kind: 'image', createdAt: t(1) }, { id: u(2), kind: 'image', createdAt: t(1) }, { id: u(3), kind: 'image', createdAt: t(1) }, { id: u(5), kind: 'image', createdAt: t(1) },
    // duas versões sem fundo da foto 1: vale a mais recente (inclusive por revisão/updatedAt)
    { id: u(10), kind: 'image', sourceId: u(1), edit: JSON.stringify({ options: { mode: 'auto' } }), createdAt: t(2) },
    { id: u(11), kind: 'image', sourceId: u(1), edit: JSON.stringify({ options: { mode: 'auto' } }), createdAt: t(3) },
    { id: u(10 + 2), kind: 'image', sourceId: u(1), edit: JSON.stringify({ options: { mode: 'auto' } }), createdAt: t(1), updatedAt: t(4) },
    // versão importada (editada por fora) não conta como sem fundo
    { id: u(20), kind: 'image', sourceId: u(5), edit: JSON.stringify({ tool: 'import' }), createdAt: t(5) },
    // versão sem fundo de uma foto que nenhum produto usa: fica fora
    { id: u(30), kind: 'image', sourceId: u(99), edit: JSON.stringify({ options: {} }), createdAt: t(5) });
  const sec = { name: 'Vitrine', slot: 'topo', background: 'panel', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null,
    components: [shelf({ source: 'cutout', blend: 'integrate', picks: [{ id: 'iphone-17', src: M(5) }] }), { ...base, type: 'featured', id: 'c2', productId: 'iphone-18', title: '', text: '', side: 'left', photo: { source: 'default', blend: 'original', picks: [] } }] };
  store.siteSection.push({ id: 'vitrine', live: JSON.stringify(sec), draft: null, position: 0, hidden: false, archivedAt: null, publishedAt: new Date() });
});

test('schema: padrão neutro, escolha por produto única e só mídia da biblioteca', () => {
  assert.deepEqual(shelfPhotoSchema.parse({}), { source: 'default', blend: 'auto', picks: [], scale: 100, pos: 'center' }, 'enquadramento neutro por padrão');
  assert.equal((componentSchema.parse(shelf(undefined)) as any).photo, null, 'prateleira antiga continua igual');
  assert.equal(catalogLookSchema.parse({ cat: 'iphone' }).photo, null);
  assert.ok(componentSchema.safeParse(shelf({ source: 'cutout', blend: 'integrate', picks: [{ id: 'iphone-18', src: M(2) }] })).success);
  assert.ok(!componentSchema.safeParse(shelf({ picks: [{ id: 'iphone-18', src: M(2) }, { id: 'iphone-18', src: M(3) }] })).success, 'duas fotos para o mesmo produto');
  for (const bad of ['https://x.com/a.png', 'javascript:alert(1)', '/api/media/../../x', '']) assert.ok(!componentSchema.safeParse(shelf({ picks: [{ id: 'iphone-18', src: bad }] })).success, bad);
  assert.ok(!componentSchema.safeParse(shelf({ blend: 'cover' })).success);
  // a foto escolhida entra na checagem de existência e no índice de uso da biblioteca (não pode ser apagada em uso)
  const refs = references({ name: 'x', components: [shelf({ picks: [{ id: 'iphone-18', src: M(42) }] })] } as any);
  assert.ok(refs.media.includes(u(42)));
});

test('versão sem fundo: a mais recente da remoção de fundo, só das fotos do produto', async () => {
  const map = await cutoutMap(store.product);
  assert.equal(map.get(M(1)), M(12), 'mais recente por updatedAt');
  assert.ok(!map.has(M(5)), 'importada não é "sem fundo"');
  assert.ok(![...map.keys()].includes('/api/media/' + u(99)));
  assert.deepEqual(cutoutsOf(store.product[0], map), { [M(1)]: M(12) });
  assert.deepEqual(cutoutsOf(store.product[1], map), {});
});

test('catálogo público: prateleiras levam a escolha de fotos; produto leva só o mapa das próprias fotos', async () => {
  const d = await (await call('catalog')).json();
  const p18 = d.products.find((p: any) => p.id === 'iphone-18'), p17 = d.products.find((p: any) => p.id === 'iphone-17');
  assert.deepEqual(p18.cutouts, { [M(1)]: M(12) });
  assert.deepEqual(p17.cutouts, {});
  assert.deepEqual(p18.colors[0][2], M(1), 'foto principal do produto não muda');
  const [shelfC, featC] = d.sections[0].components;
  assert.deepEqual(shelfC.photo, { source: 'cutout', blend: 'integrate', picks: [{ id: 'iphone-17', src: M(5) }], scale: 100, pos: 'center' });
  assert.equal(featC.photo.blend, 'original');
  assert.equal(store.media.length, 9, 'nenhuma mídia criada ou copiada');
});
