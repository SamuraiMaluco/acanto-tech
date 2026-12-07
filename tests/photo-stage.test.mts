// Fundo das fotos de produto: configuração da loja, opção por prateleira e variáveis CSS do front.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40);
const { settingsSchema, publicSettings } = await import('../lib/commerce');
const { componentSchema, photoStageSchema } = await import('../lib/site-schema');

test('loja sem configuração continua no grafite (nada muda para quem não mexer)', () => {
  const s = settingsSchema.parse({});
  assert.deepEqual(s.photoStage, { style: 'graphite', c1: '#2a2a30', c2: '#0d0d10', hero: false });
  assert.deepEqual(publicSettings(s, true).photoStage, s.photoStage);
});

test('estilos e cores validados; nada de CSS livre', () => {
  for (const style of ['graphite', 'glow', 'transparent', 'light', 'gradient', 'color']) assert.equal(photoStageSchema.parse({ style }).style, style);
  assert.equal(photoStageSchema.parse({ style: 'gradient', c1: '#FFAA00', c2: '#000000' }).c1, '#FFAA00');
  for (const bad of [{ style: 'neon' }, { style: 'color', c1: 'red' }, { style: 'color', c1: '#fff' }, { style: 'color', c1: '#000000; background:url(x)' }, { style: 'graphite', extra: 1 }])
    assert.throws(() => photoStageSchema.parse(bad), JSON.stringify(bad));
});

test('prateleira: sem escolha = igual à loja; com escolha, só estilo e cores', () => {
  const base = { type: 'products', id: 'c1', productIds: ['a'] };
  assert.equal((componentSchema.parse(base) as any).photoBg, null);
  assert.deepEqual((componentSchema.parse({ ...base, photoBg: { style: 'light' } }) as any).photoBg, { style: 'light', c1: '#2a2a30', c2: '#0d0d10' });
  assert.throws(() => componentSchema.parse({ ...base, photoBg: { style: 'light', hero: true } }), 'opção do carrossel não existe por prateleira');
});

// Carrega o sections.js real num contexto mínimo para testar a tradução estilo → variáveis CSS.
const win: any = { matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), addEventListener() {} };
vm.runInNewContext(fs.readFileSync('public/js/sections.js', 'utf8'), { window: win, document: { addEventListener() {} }, console, setTimeout: () => 0, clearTimeout() {} });
const S = win.AcantoSections;

test('front: grafite usa o CSS padrão; os demais trocam só as variáveis do palco', () => {
  assert.equal(S.stageVars({ style: 'graphite' }), null);
  assert.equal(S.stageVars(null), null);
  const t = S.stageVars({ style: 'transparent' });
  assert.equal(t['--shelf'], 'transparent'); assert.equal(t['--shelf-edge'], 'none'); assert.equal(t['--shelf-hover'], 'none');
  assert.equal(S.stageVars({ style: 'light' })._light, true);
  assert.equal(S.stageVars({ style: 'glow' })._light, false);
  assert.equal(S.stageVars({ style: 'gradient', c1: '#112233', c2: '#445566' })['--shelf'], 'linear-gradient(160deg, #112233, #445566)');
  assert.equal(S.stageVars({ style: 'color', c1: '#fafafa' })._light, true, 'cor clara usa sombra suave');
  assert.equal(S.stageVars({ style: 'color', c1: 'url(x)' })['--shelf'], '#2a2a30', 'cor inválida cai no padrão');
  for (const style of ['glow', 'transparent', 'light', 'gradient', 'color']) assert.ok(Object.keys(S.stageVars({ style })).every(k => k === '_light' || k.startsWith('--')), style);
});

test('front: aplicar e voltar ao padrão limpa as variáveis', () => {
  const props: Record<string, string> = {}, classes = new Set<string>();
  const node = { style: { setProperty: (k: string, v: string) => { props[k] = v; }, removeProperty: (k: string) => { delete props[k]; } }, classList: { toggle: (c: string, on: boolean) => { if (on) classes.add(c); else classes.delete(c); } } };
  S.applyStage(node, { style: 'light' });
  assert.ok(props['--shelf'] && classes.has('stage-light'));
  S.applyStage(node, { style: 'graphite' });
  assert.deepEqual(props, {}); assert.ok(!classes.has('stage-light'));
});

test('catálogo público entrega o fundo escolhido na prateleira e o da loja', async () => {
  const { GET } = await import('../app/api/[...path]/route');
  const { db } = await import('../lib/db');
  const store = (db as any).__store;
  for (const k of Object.keys(store)) store[k].length = 0;
  store.category = [{ id: 'iphone', name: 'iPhone', type: 'phone', parentId: null, position: 0 }];
  store.product = [{ id: 'a', cat: 'iphone', name: 'A', cond: 'Lacrado', priceCents: 1000, colors: '[["Preto","#111111"]]', options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: '[]', videoId: '', brand: 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(), archivedAt: null, extra: '{}', updatedAt: new Date() }];
  const payload = JSON.stringify({ name: 'Vitrine', slot: 'topo', components: [{ type: 'products', id: 'c1', productIds: ['a'], photoBg: { style: 'light', c1: '#2a2a30', c2: '#0d0d10' } }] });
  store.siteSection = [{ id: 'vitrine', draft: payload, live: payload, position: 0, hidden: false, archivedAt: null, publishedAt: new Date() }];
  store.siteSetting = [{ key: 'store.settings', value: JSON.stringify({ photoStage: { style: 'glow', c1: '#2a2a30', c2: '#0d0d10', hero: true } }), updatedAt: new Date() }];
  const d: any = await (await GET(new Request('https://loja.test/api/catalog') as any, { params: Promise.resolve({ path: ['catalog'] }) })).json();
  assert.deepEqual(d.sections[0].components[0].photoBg, { style: 'light', c1: '#2a2a30', c2: '#0d0d10' });
  assert.deepEqual(d.settings.photoStage, { style: 'glow', c1: '#2a2a30', c2: '#0d0d10', hero: true });
});
