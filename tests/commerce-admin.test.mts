// Painel comercial: configurações da loja, ações em massa, prateleiras e topo da loja no editor,
// com o código real de lib/commerce-admin.ts e lib/site-routes.ts sobre o banco em memória.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { commerceAdmin } from '../lib/commerce-admin';
import { siteRoute } from '../lib/site-routes';
import { loadSettings, loadCommerce } from '../lib/commerce';
import { parseExtra } from '../lib/catalog';
import { db } from '../lib/db';

const store = (db as any).__store;
const audits: string[] = [];
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown, method = 'POST') {
  const req = new Request('https://loja.test/api/' + path, { method, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) });
  try {
    const r = (await commerceAdmin(path, method, req, ok as any, fail as any, async (a, x) => { audits.push(a + ':' + x); }, 'admin-1')) || (await siteRoute(path, method, req, 'admin-1', ok as any, fail as any, async (a, x) => { audits.push(a + ':' + x); }));
    return { status: r!.status, body: await r!.json() };
  } catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos') : e.message } }; }
}
const product = (id: string, over: any = {}) => ({ id, cat: 'consoles', name: 'Console ' + id, cond: 'Lacrado', priceCents: 400000, colors: '[["","#111111"]]', options: '[]', specs: '[]', lenses: 1, published: true, available: true, featured: false, position: 0, badge: '', gallery: '[]', videoId: '', brand: 'Sony', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(), extra: '{}', ...over });
const shelf = { id: 'c1', type: 'products', title: 'Consoles', productIds: ['a'], layout: 'shelf', feed: { mode: 'manual' } };
beforeEach(() => {
  for (const k of Object.keys(store)) store[k].length = 0;
  store.category = [{ id: 'consoles', name: 'Consoles', type: 'console' }, { id: 'acessorios', name: 'Acessórios', type: 'accessory' }];
  store.product = [product('a'), product('b'), product('sem-preco', { priceCents: 0 })];
  const payload = JSON.stringify({ name: 'Vitrine', slot: 'topo', components: [shelf] });
  store.siteSection = [{ id: 'vitrine', draft: payload, live: payload, position: 0, hidden: false }];
  audits.length = 0;
});

test('configurações: padrão sem mudar nada, validação e gravação', async () => {
  const s0 = await loadSettings();
  assert.equal(s0.prices, 'env', 'padrão segue SHOW_PRICES: nada muda na loja até o dono escolher');
  assert.deepEqual(s0.payments.map(p => p.id), ['pix', 'cartao']);
  assert.deepEqual(s0.terms.map(t => t.label), ['Nota fiscal', 'Garantia', 'Produto conferido', 'Atendimento humano']);
  for (const bad of [{ ...s0, payments: [{ id: 'pix', label: 'Pix' }, { id: 'pix', label: 'Pix 2' }] }, { ...s0, payments: [{ id: 'custom', label: 'X' }] }, { ...s0, headline: 'x'.repeat(300) }, { ...s0, prices: 'talvez' }, { ...s0, quickNav: { enabled: true, items: [{ id: 'q', label: 'X', link: { kind: 'explore', q: '<b>' }, icon: 'svg-livre' }] } }]) {
    assert.equal((await call('admin/settings', { settings: bad })).status, 400, JSON.stringify(bad).slice(0, 80));
  }
  const r = await call('admin/settings', { settings: { ...s0, prices: 'public', payments: [...s0.payments, { id: 'dinheiro', label: 'Dinheiro' }] } });
  assert.equal(r.status, 200); assert.equal(r.body.pricesPublic, true);
  assert.equal((await loadSettings()).payments.length, 3);
  assert.ok(audits.some(a => a.startsWith('settings.save')));
});

test('ações em massa: prévia não grava, desconto respeita preço, condição precisa existir', async () => {
  const prev = await call('admin/products/bulk', { ids: ['a', 'sem-preco'], action: 'discount', value: { mode: 'percent', value: 20 }, preview: true });
  assert.equal(prev.status, 200);
  assert.deepEqual(prev.body.rows.map((r: any) => [r.id, r.before, r.after, !!r.skip]), [['a', 400000, 320000, false], ['sem-preco', 0, 0, true]]);
  assert.equal(parseExtra(store.product[0].extra).discount, null, 'prévia não grava nada');
  assert.equal((await call('admin/products/bulk', { ids: ['a'], action: 'discount', value: { mode: 'percent', value: 20, condition: 'boleto' } })).status, 400, 'forma de pagamento inexistente');
  assert.equal((await call('admin/products/bulk', { ids: ['a'], action: 'discount', value: { mode: 'percent', value: 95 } })).status, 400, 'acima de 90%');
  const big = await call('admin/products/bulk', { ids: ['a'], action: 'discount', value: { mode: 'amount', value: 500000 } });
  assert.equal(big.status, 400, 'desconto maior que o preço fica de fora');
  const okr = await call('admin/products/bulk', { ids: ['a', 'b', 'sem-preco'], action: 'discount', value: { mode: 'percent', value: 15, condition: 'pix' } });
  assert.equal(okr.status, 200); assert.equal(okr.body.count, 2); assert.equal(okr.body.skipped, 1);
  assert.equal(store.product[0].priceCents, 400000, 'preço original nunca é sobrescrito');
  const c = await loadCommerce();
  assert.equal(c.offers.filter(o => o.kind === 'product').length, 2);
  assert.equal((await call('admin/products/bulk', { ids: ['a', 'b'], action: 'discountOff' })).body.count, 2);
  assert.equal((await loadCommerce()).offers.filter(o => o.kind === 'product').length, 0, 'desligado: preço normal volta');
});

test('ações em massa: disponibilidade, visibilidade, categoria e preço consultar; ids inválidos recusados', async () => {
  assert.equal((await call('admin/products/bulk', { ids: ['a'], action: 'available', value: false })).status, 200);
  assert.equal(store.product[0].available, false);
  assert.equal((await call('admin/products/bulk', { ids: ['a', 'b'], action: 'publish', value: false })).body.count, 2);
  assert.equal((await call('admin/products/bulk', { ids: ['a'], action: 'category', value: 'acessorios' })).status, 200);
  assert.equal(store.product[0].cat, 'acessorios');
  assert.equal((await call('admin/products/bulk', { ids: ['a'], action: 'category', value: 'nao-existe' })).status, 400);
  assert.equal((await call('admin/products/bulk', { ids: ['b'], action: 'priceVisibility', value: 'consult' })).status, 200);
  assert.equal(store.product[1].priceVisibility, 'consult');
  assert.equal((await call('admin/products/bulk', { ids: ['../x'], action: 'available', value: true })).status, 400);
  assert.equal((await call('admin/products/bulk', { ids: ['fantasma'], action: 'available', value: true })).status, 404);
  assert.equal((await call('admin/products/bulk', { ids: ['a'], action: 'apagar-tudo' })).status, 400);
});

test('prateleiras: colocar e tirar produto vale no ar, no rascunho e na cópia do editor; nunca apaga do catálogo', async () => {
  store.siteSetting = [{ key: 'home.editor.working', value: JSON.stringify({ sections: [{ id: 'vitrine', hidden: false, payload: { name: 'Vitrine', slot: 'topo', components: [shelf] } }], removed: [] }), updatedAt: new Date() }];
  const list = await call('admin/shelves', undefined, 'GET');
  assert.deepEqual(list.body.map((s: any) => [s.sectionId, s.componentId, s.title]), [['vitrine', 'c1', 'Consoles']]);
  assert.equal((await call('admin/shelves/add', { sectionId: 'vitrine', componentId: 'c1', productIds: ['b'] })).status, 200);
  const live = JSON.parse(store.siteSection[0].live), w = JSON.parse(store.siteSetting[0].value);
  assert.deepEqual(live.components[0].productIds, ['a', 'b']);
  assert.deepEqual(w.sections[0].payload.components[0].productIds, ['a', 'b'], 'publicar o editor depois não desfaz');
  assert.equal((await call('admin/shelves/remove', { sectionId: 'vitrine', componentId: 'c1', productIds: ['a'] })).status, 200);
  assert.deepEqual(JSON.parse(store.siteSection[0].live).components[0].productIds, ['b']);
  assert.equal(store.product.length, 3, 'tirar da prateleira não exclui o produto');
  assert.equal((await call('admin/shelves/add', { sectionId: 'vitrine', componentId: 'c1', productIds: ['nao-existe'] })).status, 404);
  assert.equal((await call('admin/shelves/add', { sectionId: 'outra', componentId: 'c1', productIds: ['a'] })).status, 404);
});

test('editor: topo da loja só muda ao publicar e passa pela validação', async () => {
  const working = { sections: [{ id: 'vitrine', hidden: false, payload: { name: 'Vitrine', slot: 'topo', components: [shelf] } }], removed: [], settings: { headline: 'Novo título', motion: 'subtle', intro: { enabled: false } } };
  assert.equal((await call('admin/site/editor', { working })).status, 200);
  assert.equal((await loadSettings()).headline, 'Seu próximo nível de tecnologia começa aqui.', 'rascunho não muda a loja');
  assert.equal((await call('admin/site/editor', { working: { ...working, settings: { prices: 'public' } } })).status, 400, 'o editor não mexe em preços e pagamento');
  const bad = await call('admin/site/publish', { working: { ...working, settings: { motion: 'turbo' } } });
  assert.equal(bad.status, 400); assert.equal(bad.body.section, -1);
  assert.equal((await call('admin/site/publish', { working })).status, 200);
  const s = await loadSettings();
  assert.equal(s.headline, 'Novo título'); assert.equal(s.motion, 'subtle'); assert.equal(s.intro.enabled, false);
  assert.equal(s.payments.length, 2, 'o resto das configurações fica como estava');
});

test('editor: desconto de prateleira com forma de pagamento que a loja não oferece é recusado na publicação', async () => {
  const c = { ...shelf, discount: { enabled: true, mode: 'percent', value: 10, condition: 'boleto', conditionLabel: '', name: '', applyTo: 'all', listed: [], excludeProducts: [], excludeVariants: [], startsAt: null, endsAt: null, show: { badge: true, strike: true, saved: false, countdown: false } } };
  const r = await call('admin/site/publish', { working: { sections: [{ id: 'vitrine', hidden: false, payload: { name: 'Vitrine', slot: 'topo', components: [c] } }], removed: [] } });
  assert.equal(r.status, 400); assert.equal(r.body.section, 0); assert.equal(r.body.component, 0);
  c.discount.condition = 'pix';
  assert.equal((await call('admin/site/publish', { working: { sections: [{ id: 'vitrine', hidden: false, payload: { name: 'Vitrine', slot: 'topo', components: [c] } }], removed: [] } })).status, 200);
  const offers = (await loadCommerce()).offers.filter(o => o.kind === 'shelf');
  assert.equal(offers.length, 1); assert.equal(offers[0].conditionLabel, 'no Pix');
});
