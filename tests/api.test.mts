// Permissões e catálogo público passando pelo handler real de app/api/[...path]/route.ts.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const { GET, POST } = await import('../app/api/[...path]/route');
const { db } = await import('../lib/db');
const store = (db as any).__store;
const call = (fn: any, path: string, init: RequestInit = {}) => fn(new Request('https://loja.test/api/' + path, init), { params: Promise.resolve({ path: path.split('?')[0].split('/') }) });

before(() => {
  for (const k of Object.keys(store)) store[k].length = 0;
  store.category = [{ id: 'iphone', name: 'iPhone', type: 'phone' }];
  store.product = [
    { id: 'iphone-18', cat: 'iphone', name: 'iPhone 18', cond: 'Lacrado', priceCents: 700000, colors: '[["Preto","#111111"]]', options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: '[]', videoId: '' },
    { id: 'rascunho', cat: 'iphone', name: 'Rascunho', cond: 'Lacrado', priceCents: 1, colors: '[["Preto","#111111"]]', options: '[]', specs: '[]', lenses: 2, published: false, available: true, featured: false, position: 1, badge: '', gallery: '[]', videoId: '' }];
  const sec = (name: string) => JSON.stringify({ name, slot: 'topo', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: [{ type: 'heading', id: 'c1', span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null, title: name, subtitle: '', size: 'lg' }] });
  store.siteSection = [{ id: 'publico', draft: sec('Rascunho secreto'), live: sec('Publicado'), position: 0, hidden: false }, { id: 'so-rascunho', draft: sec('Nunca publicado'), live: null, position: 1, hidden: false }];
  store.promotion = [{ id: 'p-rascunho', draft: JSON.stringify({ name: 'Promo rascunho', items: [] }), live: null, position: 0 }];
});

test('catálogo público: só produtos, espaços e promoções publicados; nenhum rascunho', async () => {
  const r = await call(GET, 'catalog'); const d = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(d.products.map((p: any) => p.id), ['iphone-18']);
  assert.deepEqual(d.sections.map((s: any) => s.name), ['Publicado']);
  assert.ok(!JSON.stringify(d).includes('Rascunho secreto') && !JSON.stringify(d).includes('Nunca publicado') && !JSON.stringify(d).includes('Promo rascunho'));
  assert.equal(d.promotions.length, 0);
});

test('visitante não acessa rotas administrativas nem rascunhos', async () => {
  for (const path of ['admin/sections', 'admin/promotions', 'admin/sections/versions', 'admin/site/editor', 'admin/sections/version?id=x']) {
    const r = await call(GET, path); assert.equal(r.status, 401, path);
  }
  for (const path of ['admin/settings', 'admin/shelves', 'favorites']) { const r = await call(GET, path); assert.equal(r.status, 401, path); }
  const post = await call(POST, 'admin/sections/publish', { method: 'POST', headers: { origin: 'https://loja.test', 'content-type': 'application/json' }, body: JSON.stringify({ payload: {} }) });
  assert.equal(post.status, 401);
  for (const path of ['admin/site/editor', 'admin/site/publish', 'admin/products/quick', 'admin/settings', 'admin/products/bulk', 'admin/shelves/add', 'admin/shelves/remove', 'admin/products/lifecycle', 'admin/products/dependencies', 'admin/products/delete', 'admin/seo/preview', 'favorites', 'admin/categories/impact', 'admin/categories/delete', 'admin/legal/privacy/publish']) {
    const r = await call(POST, path, { method: 'POST', headers: { origin: 'https://loja.test', 'content-type': 'application/json' }, body: JSON.stringify({ working: { sections: [], removed: [] }, items: [{ id: 'iphone-18', priceCents: 1 }] }) });
    assert.equal(r.status, 401, path);
  }
  assert.equal(store.product[0].priceCents, 700000, 'preço não mudou');
});

test('rascunho do editor visual nunca chega ao catálogo público', async () => {
  store.siteSetting = [{ key: 'home.editor.working', value: JSON.stringify({ sections: [{ id: 'tmp-x', hidden: false, payload: { name: 'Segredo do editor', components: [] } }], removed: [] }), updatedAt: new Date() }];
  const d = await (await call(GET, 'catalog')).json();
  assert.ok(!JSON.stringify(d).includes('Segredo do editor'));
  store.siteSetting = [];
});

test('CSRF: POST de outra origem é recusado antes de qualquer coisa', async () => {
  for (const origin of ['https://evil.example', '', 'null']) {
    const r = await call(POST, 'admin/sections/delete', { method: 'POST', headers: origin ? { origin } : {}, body: '{"id":"publico"}' });
    assert.equal(r.status, 403, origin || '(sem origem)');
  }
  assert.equal(store.siteSection.length, 2, 'nada foi apagado');
});

test('vídeo: limite de tamanho só é ampliado na rota de vídeo', async () => {
  const big = await call(POST, 'admin/upload', { method: 'POST', headers: { origin: 'https://loja.test', 'content-length': String(20 * 1024 * 1024) }, body: 'x' });
  assert.equal(big.status, 413);
  const vid = await call(POST, 'admin/upload-video', { method: 'POST', headers: { origin: 'https://loja.test', 'content-length': String(20 * 1024 * 1024) }, body: 'x' });
  assert.equal(vid.status, 401, 'passa do limite de tamanho, mas ainda exige sessão de administrador');
});

/* ------------------------------------------------ pré-venda sem login (WhatsApp direto) */
const buy = (body: unknown, ip = '203.0.113.7') => call(POST, 'purchase', { method: 'POST', headers: { origin: 'https://loja.test', 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) });

test('visitante sem conta gera a mensagem do WhatsApp: validada no servidor, sem dado pessoal', async () => {
  const r = await buy({ id: 'iphone-18', color: 0, opts: [], qty: 1, payment: 'definir' });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.match(d.url, /^https:\/\/wa\.me\/\d+\?text=/);
  assert.match(d.message, /Produto: iPhone 18/); assert.match(d.message, /Link do produto: .*\/produtos\/iphone-18/);
  assert.doesNotMatch(d.message, /Meu nome|@|e-mail|telefone/i, 'nenhum dado pessoal');
  assert.equal((store.audit || []).filter((a: any) => /purchase|venda/i.test(a.action || '')).length, 0, 'nada é registrado como venda ou mensagem enviada');
});

test('visitante: rascunho, produto inexistente, variante inválida e indisponível são recusados no servidor', async () => {
  assert.equal((await buy({ id: 'rascunho', color: 0, opts: [], qty: 1 })).status, 404);
  assert.equal((await buy({ id: 'nao-existe', color: 0, opts: [], qty: 1 })).status, 404);
  assert.equal((await buy({ id: 'iphone-18', color: 9, opts: [], qty: 1 })).status, 400);
  assert.equal((await buy({ id: 'iphone-18', color: 0, opts: [], qty: 99 })).status, 400);
  assert.equal((await buy({ id: '../admin', color: 0 })).status, 400);
  store.product[0].available = false;
  const off = await buy({ id: 'iphone-18', color: 0, opts: [], qty: 1 }); assert.equal(off.status, 409); assert.equal((await off.json()).code, 'unavailable');
  store.product[0].available = true;
  const bad = await call(POST, 'purchase', { method: 'POST', headers: { origin: 'https://site-malicioso.test', 'content-type': 'application/json' }, body: JSON.stringify({ id: 'iphone-18', color: 0 }) });
  assert.equal(bad.status, 403, 'origem de outro site não pode usar a pré-venda');
});

test('visitante: limite por IP contra abuso; não vira acesso administrativo', async () => {
  let last = 200;
  for (let i = 0; i < 32; i++) last = (await buy({ id: 'iphone-18', color: 0, opts: [], qty: 1 }, '198.51.100.9')).status;
  assert.equal(last, 429);
  assert.equal((await buy({ id: 'iphone-18', color: 0, opts: [], qty: 1 }, '198.51.100.10')).status, 200, 'outro visitante segue normal');
  const adm = await call(GET, 'admin/sections'); assert.equal(adm.status, 401);
});
