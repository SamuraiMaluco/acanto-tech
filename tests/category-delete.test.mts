// Exclusão segura de categoria (lib/category-lifecycle.ts): nenhum produto apagado, referências trocadas,
// catálogo limpo, endereço antigo com 308/410 e referências quebradas bloqueadas.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { categoryRoute, removedCategories, rewriteCategory, forgetRemovedCategory } from '../lib/category-lifecycle';
import { checkReferences } from '../lib/site';
import { categoryPage } from '../lib/seo-pages';
import { db } from '../lib/db';

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
const audits: string[] = [];
async function call(path: string, body: unknown) {
  const r = await categoryRoute(path, 'POST', new Request('https://loja.test/api/' + path, { method: 'POST', body: JSON.stringify(body) }), ok as any, fail as any, async (a, res) => { audits.push(a + ':' + res); });
  return { status: r!.status, body: await r!.json() as any };
}
const prod = (id: string, cat: string, extra: any = {}) => ({ id, cat, name: id, published: true, publishedAt: new Date(), archivedAt: null, priceCents: 100000, colors: '[]', options: '[]', specs: '[]', gallery: '[]', position: 0, available: true, cond: 'Lacrado', brand: 'Apple', ...extra });
const sec = (id: string, components: any[]) => ({ id, live: JSON.stringify({ name: 'Espaço ' + id, slot: 'topo', components }), draft: null, position: 0, archivedAt: null, hidden: false });

beforeEach(async () => {
  for (const m of ['category', 'product', 'siteSection', 'siteSetting', 'promotion', 'media', 'favorite']) void (db as any)[m];
  for (const k of Object.keys(store)) store[k].length = 0; audits.length = 0;
  store.category.push({ id: 'watch', name: 'Watch', type: 'watch', parentId: null, position: 0 }, { id: 'iphone', name: 'iPhone', type: 'phone', parentId: null, position: 1 }, { id: 'vazia', name: 'Vazia', type: 'other', parentId: null, position: 2 });
  store.product.push(prod('watch-9', 'watch'), prod('watch-se', 'watch', { published: false, publishedAt: new Date() }), prod('watch-rasc', 'watch', { published: false, publishedAt: null }), prod('watch-old', 'watch', { published: false, archivedAt: new Date() }), prod('iphone-17', 'iphone'));
});

test('categoria vazia e sem referências: exclui com confirmação; endereço antigo responde 410', async () => {
  assert.equal((await call('admin/categories/delete', { id: 'vazia' })).status, 400, 'sem confirmação, não');
  const imp = await call('admin/categories/impact', { id: 'vazia' });
  assert.equal(imp.body.products.total, 0); assert.equal(imp.body.dependencies.length, 0);
  const r = await call('admin/categories/delete', { id: 'vazia', confirm: true });
  assert.equal(r.status, 200); assert.ok(!store.category.some((c: any) => c.id === 'vazia'));
  assert.deepEqual((await removedCategories()).map(x => [x.id, x.to]), [['vazia', null]]);
  const page = await categoryPage(new Request('https://acantotech.com/categorias/vazia'), 'vazia');
  assert.equal(page.status, 410, 'some do Google sem jogar o visitante na página inicial');
});

test('com produtos: informa por estado, exige destino e move todos sem apagar nada', async () => {
  const imp = await call('admin/categories/impact', { id: 'watch' });
  assert.deepEqual(imp.body.products, { total: 4, published: 1, hidden: 1, draft: 1, archived: 1 });
  const no = await call('admin/categories/delete', { id: 'watch', confirm: true });
  assert.equal(no.status, 409); assert.match(no.body.error, /para qual categoria/);
  assert.equal((await call('admin/categories/delete', { id: 'watch', confirm: true, moveTo: 'watch' })).status, 400, 'não move para ela mesma');
  assert.equal((await call('admin/categories/delete', { id: 'watch', confirm: true, moveTo: 'nao-existe' })).status, 400);
  const before = store.product.filter((p: any) => p.cat === 'watch').map((p: any) => ({ ...p, cat: 'iphone' }));
  const r = await call('admin/categories/delete', { id: 'watch', confirm: true, moveTo: 'iphone' });
  assert.equal(r.status, 200); assert.equal(r.body.moved, 4);
  assert.equal(store.product.length, 5, 'nenhum produto excluído');
  for (const b of before) { const now = store.product.find((p: any) => p.id === b.id); assert.equal(now.cat, 'iphone'); assert.equal(now.published, b.published); assert.equal(String(now.archivedAt), String(b.archivedAt)); assert.equal(now.priceCents, b.priceCents); }
  // Endereço antigo leva para a categoria que recebeu os produtos (308), não para a página inicial.
  const page = await categoryPage(new Request('https://acantotech.com/categorias/watch'), 'watch');
  assert.equal(page.status, 308); assert.match(page.headers.get('location') || '', /\/categorias\/iphone$/);
  assert.ok(audits.some(a => a.startsWith('category.delete:watch → iphone')));
});

test('referências em espaços, rascunhos, editor e topo passam para a categoria escolhida; catálogo é limpo', async () => {
  store.siteSection.push(sec('s1', [{ type: 'button', id: 'b1', label: 'Ver relógios', link: { kind: 'category', id: 'vazia' } }, { type: 'products', id: 'p1', feed: { mode: 'auto', cat: 'vazia', brand: '', cond: '', onlyAvailable: false, recentDays: 0, limit: 12 } }]));
  store.siteSection.push({ ...sec('cat', [{ type: 'catalog', id: 'c', catOrder: ['vazia', 'iphone'], sorts: [{ cat: 'vazia', mode: 'alpha', ids: [] }], looks: [{ cat: 'vazia', layout: 'grid' }, { cat: 'iphone', layout: 'carousel' }] }]) });
  store.siteSetting.push({ key: 'home.editor.working', value: JSON.stringify({ sections: [{ id: 's1', payload: { name: 'X', components: [{ type: 'button', link: { kind: 'explore', cat: 'vazia' } }] } }] }) });
  store.siteSetting.push({ key: 'store.settings', value: JSON.stringify({ hero: { slides: [{ id: 'h', kind: 'category', ref: 'vazia' }] }, quickNav: { items: [{ id: 'n', link: { kind: 'category', id: 'vazia' } }] } }) });
  const imp = await call('admin/categories/impact', { id: 'vazia' });
  const where = imp.body.dependencies.map((d: any) => d.where + ' · ' + d.what);
  assert.ok(where.some((w: string) => /Espaço “Espaço s1”.*link/.test(w)) && where.some((w: string) => /prateleira automática/.test(w)));
  assert.ok(where.some((w: string) => /alterações ainda não publicadas/.test(w)) && where.some((w: string) => /slide do topo/.test(w)));
  assert.ok(imp.body.dependencies.some((d: any) => !d.blocking && /catálogo completo/.test(d.what)), 'catálogo só informa');
  const no = await call('admin/categories/delete', { id: 'vazia', confirm: true });
  assert.equal(no.status, 409, 'com links e prateleira apontando, pede substituta'); assert.ok(no.body.dependencies.length >= 4);
  const r = await call('admin/categories/delete', { id: 'vazia', confirm: true, moveTo: 'watch' });
  assert.equal(r.status, 200);
  const s1 = JSON.parse(store.siteSection.find((x: any) => x.id === 's1').live);
  assert.deepEqual(s1.components[0].link, { kind: 'category', id: 'watch' }); assert.equal(s1.components[1].feed.cat, 'watch');
  const cat = JSON.parse(store.siteSection.find((x: any) => x.id === 'cat').live).components[0];
  assert.deepEqual(cat.catOrder, ['iphone']); assert.deepEqual(cat.sorts, []); assert.deepEqual(cat.looks.map((l: any) => l.cat), ['iphone'], 'aparência das outras categorias preservada');
  const w = JSON.parse(store.siteSetting.find((x: any) => x.key === 'home.editor.working').value);
  assert.equal(w.sections[0].payload.components[0].link.cat, 'watch');
  const st = JSON.parse(store.siteSetting.find((x: any) => x.key === 'store.settings').value);
  assert.equal(st.hero.slides[0].ref, 'watch'); assert.equal(st.quickNav.items[0].link.id, 'watch');
});

test('subcategorias bloqueiam até serem movidas; versão antiga com categoria excluída é recusada', async () => {
  store.category.push({ id: 'watch-ultra', name: 'Watch Ultra', type: 'watch', parentId: 'watch', position: 3 });
  const r = await call('admin/categories/delete', { id: 'watch', confirm: true, moveTo: 'iphone' });
  assert.equal(r.status, 409); assert.match(r.body.error, /subcategorias: Watch Ultra/);
  assert.equal(store.product.filter((p: any) => p.cat === 'watch').length, 4, 'nada mudou');
  await call('admin/categories/delete', { id: 'vazia', confirm: true });
  const problem = await checkReferences({ name: 'Antigo', slot: 'topo', components: [{ type: 'button', id: 'b', link: { kind: 'category', id: 'vazia' } }] } as any);
  assert.match(problem || '', /categoria escolhida não existe mais/);
  assert.equal(await checkReferences({ name: 'Ok', slot: 'topo', components: [{ type: 'button', id: 'b', link: { kind: 'category', id: 'iphone' } }] } as any), null);
});

test('categoria nova com o endereço de uma excluída volta a valer normalmente', async () => {
  await call('admin/categories/delete', { id: 'vazia', confirm: true });
  await forgetRemovedCategory('vazia');
  assert.equal((await removedCategories()).length, 0);
  const hits: any[] = []; rewriteCategory({ link: { kind: 'category', id: 'outra' } }, 'vazia', null, hits); assert.equal(hits.length, 0);
});
