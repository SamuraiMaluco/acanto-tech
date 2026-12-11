// Aparência própria de cada prateleira automática do catálogo completo (formato, fundos, espaçamento…).
// Só aparência: os produtos continuam automáticos. Código real de lib/site-schema.ts, site-routes.ts e site.ts.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { siteRoute } from '../lib/site-routes';
import { sectionSchema, componentSchema, catalogLookSchema } from '../lib/site-schema';
import { publicSections } from '../lib/site';
import { db } from '../lib/db';

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown) {
  const req = new Request('https://loja.test/api/' + path, { method: 'POST', body: JSON.stringify(body) });
  try { const r = await siteRoute(path, 'POST', req, 'admin-1', ok as any, fail as any, async () => {}); return { status: r!.status, body: await r!.json() as any }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos') : e.message } }; }
}
const AIR = { cat: 'airpods', layout: 'carousel', background: 'deep', photoBg: { style: 'glow', c1: '#2a2a30', c2: '#0d0d10' } };
const MAC = { cat: 'mac', layout: 'grid', background: 'stage', spacing: 'airy', width: 'wide', align: 'center', animation: 'rise', subtitle: 'Notebooks com garantia', priceDisplay: 'from' };
const catalog = (looks: any[]) => ({ name: 'Catálogo completo', slot: 'catalogo', components: [{ type: 'catalog', id: 'cat1', catOrder: ['iphone'], sorts: [{ cat: 'iphone', mode: 'alpha' }], looks }] });
const working = (sections: any[]) => ({ working: { sections: sections.map((p, i) => ({ id: p.id || 'tmp-' + i, hidden: false, payload: p.payload || p })), removed: [] } });

beforeEach(() => { for (const k of Object.keys(store)) store[k].length = 0; });

test('schema: cada categoria tem a própria aparência; padrões = prateleira de sempre', () => {
  const c = componentSchema.parse(catalog([AIR, MAC]).components[0]) as any;
  assert.equal(c.looks.length, 2);
  assert.deepEqual(c.looks[0], { cat: 'airpods', layout: 'carousel', subtitle: '', priceDisplay: 'auto', photoBg: { style: 'glow', c1: '#2a2a30', c2: '#0d0d10' }, photo: null, background: 'deep', spacing: 'normal', width: 'contained', align: 'start', animation: 'none' });
  assert.equal(c.looks[1].layout, 'grid'); assert.equal(c.looks[1].width, 'wide');
  assert.deepEqual(catalogLookSchema.parse({ cat: 'watch' }), { cat: 'watch', layout: 'shelf', subtitle: '', priceDisplay: 'auto', photoBg: null, photo: null, background: 'none', spacing: 'normal', width: 'contained', align: 'start', animation: 'none' });
  // Catálogo gravado antes desta versão continua válido, sem aparência própria.
  assert.deepEqual((componentSchema.parse({ type: 'catalog', id: 'x', catOrder: [], sorts: [] }) as any).looks, []);
});

test('schema: só formatos e opções existentes; uma aparência por categoria; nada de escolher produtos', () => {
  assert.throws(() => componentSchema.parse(catalog([{ cat: 'mac', layout: 'editorial' }]).components[0]), 'formato inexistente');
  assert.throws(() => componentSchema.parse(catalog([{ cat: 'mac', background: 'neon' }]).components[0]));
  assert.throws(() => componentSchema.parse(catalog([{ cat: 'Mac Book' }]).components[0]), 'id estável da categoria');
  assert.throws(() => componentSchema.parse(catalog([{ cat: 'mac', productIds: ['x'] }]).components[0]), 'aparência não escolhe produtos');
  assert.throws(() => componentSchema.parse(catalog([{ cat: 'mac' }, { cat: 'mac', layout: 'grid' }]).components[0]), /repetida/);
  assert.throws(() => sectionSchema.parse({ ...catalog([AIR]), components: [catalog([AIR]).components[0], { type: 'divider', id: 'd' }] }), /sozinho/, 'continua sozinho no espaço');
});

test('publicar: aparências gravadas e entregues à loja; rascunho não muda a loja; continuam editáveis', async () => {
  let r = await call('admin/site/publish', working([{ id: 'tmp-c', payload: catalog([AIR, MAC]) }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  let pub = await publicSections() as any[];
  const looks = () => pub.find(s => s.components[0].type === 'catalog').components[0].looks;
  assert.deepEqual(looks().map((l: any) => [l.cat, l.layout, l.background]), [['airpods', 'carousel', 'deep'], ['mac', 'grid', 'stage']]);
  // Rascunho com outra aparência: a loja segue a publicada.
  const id = store.siteSection[0].id;
  await call('admin/site/editor', working([{ id, payload: catalog([{ ...AIR, layout: 'grid' }, MAC]) }]));
  pub = await publicSections() as any[]; assert.equal(looks()[0].layout, 'carousel', 'publicado intacto enquanto há rascunho');
  // Editar de novo e publicar: vale a nova; ordem dos produtos e das categorias preservadas.
  r = await call('admin/site/publish', working([{ id, payload: catalog([{ ...AIR, layout: 'grid', background: 'panel' }, { ...MAC, layout: 'shelf' }]) }]));
  assert.equal(r.status, 200);
  pub = await publicSections() as any[];
  assert.deepEqual(looks().map((l: any) => [l.cat, l.layout, l.background]), [['airpods', 'grid', 'panel'], ['mac', 'shelf', 'stage']]);
  const c = pub.find(s => s.components[0].type === 'catalog').components[0];
  assert.deepEqual([c.catOrder, c.sorts[0].mode], [['iphone'], 'alpha']);
  // Catálogo continua obrigatório e único mesmo personalizado.
  assert.equal((await call('admin/sections/delete', { id })).status, 400);
  assert.equal((await call('admin/sections/duplicate', { id })).status, 400);
});

test('loja e editor: o catálogo usa o mesmo renderizador das prateleiras convencionais', () => {
  const sec = fs.readFileSync('public/js/sections.js', 'utf8'), app = fs.readFileSync('public/js/app.js', 'utf8');
  assert.match(sec, /g\.append\(shelfBody\(list, c\.layout, ctx, mode/, 'prateleira convencional usa shelfBody');
  assert.match(sec, /shelfBody: shelfBody/);
  assert.match(app, /window\.AcantoSections\.shelfBody\(list, look\.layout/, 'catálogo usa o mesmo shelfBody');
  assert.match(app, /if \(!look\) \{ tmp\.innerHTML = '<div class="row" id="cat-'/, 'sem aparência própria: prateleira de sempre');
  const pv = fs.readFileSync('public/js/preview.js', 'utf8'), ed = fs.readFileSync('public/js/admin-site.js', 'utf8');
  assert.match(pv, /catRow: crow\.dataset\.cat/, 'clique na prateleira da prévia');
  assert.match(ed, /function drawCatRow\(\)/); assert.match(ed, /'Editar aparência de ' \+ cat\.name/);
});
