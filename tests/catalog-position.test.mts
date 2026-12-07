// Catálogo completo: componente obrigatório, único e automático, com posição, ordem de categorias e de
// produtos escolhidas no editor. Código real de lib/site-routes.ts e lib/site-schema.ts (Prisma em memória).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { siteRoute } from '../lib/site-routes';
import { sectionSchema, componentSchema, hasCatalog } from '../lib/site-schema';
import { db } from '../lib/db';

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown, method = 'POST') {
  const req = new Request('https://loja.test/api/' + path, { method, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) });
  try { const r = await siteRoute(path, method, req, 'admin-1', ok as any, fail as any, async () => {}); return { status: r!.status, body: await r!.json() as any }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos') : e.message } }; }
}
const catalogComp = (over: object = {}) => ({ type: 'catalog', id: 'cat1', catOrder: ['motos', 'iphone'], sorts: [{ cat: 'iphone', mode: 'manual', ids: ['iphone-16', 'iphone-17'] }, { cat: 'ipad', mode: 'price-desc' }], ...over });
const catalogSec = (over: object = {}) => ({ name: 'Catálogo completo', slot: 'catalogo', components: [catalogComp()], ...over });
const heading = (title: string) => ({ name: title, slot: 'topo', components: [{ type: 'heading', id: 'h' + title.length, title }] });

beforeEach(() => { for (const k of Object.keys(store)) store[k].length = 0; });

test('schema: catálogo válido com ordem de categorias e de produtos; padrões preservam o atual', () => {
  const s = sectionSchema.parse(catalogSec()) as any;
  assert.equal(hasCatalog(s), true);
  assert.deepEqual(s.components[0].catOrder, ['motos', 'iphone']);
  assert.deepEqual(s.components[0].sorts[1], { cat: 'ipad', mode: 'price-desc', ids: [] });
  const bare = componentSchema.parse({ type: 'catalog', id: 'x' }) as any;
  assert.deepEqual([bare.catOrder, bare.sorts, bare.photoBg], [[], [], null], 'sem escolha = ordem do cadastro');
  assert.equal(hasCatalog(JSON.stringify(s)), true); assert.equal(hasCatalog('{}'), false); assert.equal(hasCatalog('xx'), false);
});

test('schema: catálogo não pode ser ocultado por tela, agendado nem dividir o espaço', () => {
  assert.throws(() => componentSchema.parse(catalogComp({ visibility: 'mobile' })), /aparece sempre/);
  assert.throws(() => componentSchema.parse(catalogComp({ startsAt: '2026-01-01T00:00:00.000Z', endsAt: '2027-01-01T00:00:00.000Z' })), /aparece sempre/);
  assert.throws(() => sectionSchema.parse(catalogSec({ components: [catalogComp(), { type: 'divider', id: 'd' }] })), /sozinho/);
  assert.throws(() => sectionSchema.parse(catalogSec({ visibility: 'desktop' })), /sozinho/);
  assert.throws(() => sectionSchema.parse(catalogSec({ startsAt: '2026-01-01T00:00:00.000Z' })), /sozinho/);
  assert.throws(() => componentSchema.parse(catalogComp({ sorts: [{ cat: 'ipad', mode: 'secret-price' }] })), 'só os modos conhecidos');
  assert.throws(() => componentSchema.parse(catalogComp({ catOrder: ['Não É Slug'] })), 'só ids');
});

const working = (sections: any[], removed: string[] = []) => ({ working: { sections: sections.map((p, i) => ({ id: p.id || 'tmp-' + i, hidden: !!p.hidden, payload: p.payload || p })), removed } });

test('publicar: posição livre entre espaços; ordem e escolhas gravadas; uma única vez', async () => {
  const r = await call('admin/site/publish', working([heading('Antes'), { id: 'tmp-cat', payload: catalogSec({ slot: 'topo' }) }, heading('Depois')]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const rows = [...store.siteSection].sort((a: any, b: any) => a.position - b.position);
  assert.deepEqual(rows.map((x: any) => JSON.parse(x.live).name), ['Antes', 'Catálogo completo', 'Depois'], 'catálogo entre dois espaços');
  assert.deepEqual(JSON.parse(rows[1].live).components[0].catOrder, ['motos', 'iphone']);
  const two = await call('admin/site/publish', working([catalogSec(), catalogSec({ slot: 'final' })]));
  assert.equal(two.status, 400); assert.match(two.body.error, /uma vez/);
});

test('publicar: não deixa ocultar nem excluir o catálogo que já existe', async () => {
  await call('admin/site/publish', working([{ id: 'tmp-c', payload: catalogSec() }]));
  const id = store.siteSection[0].id;
  const hidden = await call('admin/site/publish', working([{ id, hidden: true, payload: catalogSec() }]));
  assert.equal(hidden.status, 400); assert.match(hidden.body.error, /obrigatório/);
  const removed = await call('admin/site/publish', working([heading('Outro')], [id]));
  assert.equal(removed.status, 400); assert.match(removed.body.error, /obrigatório/);
  const dropped = await call('admin/site/publish', working([heading('Outro')]));
  assert.equal(dropped.status, 400, 'sumir do rascunho também é excluir');
  assert.equal(store.siteSection.filter((r: any) => hasCatalog(r.live)).length, 1, 'continua publicado');
  const moved = await call('admin/site/publish', working([heading('Outro'), { id, payload: catalogSec({ slot: 'final', background: 'panel' }) }]));
  assert.equal(moved.status, 200, 'mudar de lugar e de aparência pode');
});

test('rotas individuais: excluir, ocultar, despublicar, duplicar e segundo catálogo são recusados', async () => {
  await call('admin/site/publish', working([{ id: 'tmp-c', payload: catalogSec() }, heading('Livre')]));
  const cat = store.siteSection.find((r: any) => hasCatalog(r.live)).id, other = store.siteSection.find((r: any) => !hasCatalog(r.live)).id;
  for (const [path, body] of [['admin/sections/delete', { id: cat }], ['admin/sections/hide', { id: cat, hidden: true }], ['admin/sections/unpublish', { id: cat }], ['admin/sections/duplicate', { id: cat }]] as const) {
    const r = await call(path, body); assert.equal(r.status, 400, path); assert.match(r.body.error, /obrigatório/);
  }
  assert.equal((await call('admin/sections/hide', { id: cat, hidden: false })).status, 200, 'mostrar pode');
  const second = await call('admin/sections/save', { payload: catalogSec() });
  assert.equal(second.status, 400); assert.match(second.body.error, /uma vez/);
  const intoOther = await call('admin/sections/save', { id: other, payload: catalogSec() });
  assert.equal(intoOther.status, 400, 'virar catálogo num espaço comum também não');
  assert.equal((await call('admin/sections/save', { id: cat, payload: catalogSec({ background: 'deep' }) })).status, 200, 'o próprio catálogo pode ser salvo');
  assert.equal((await call('admin/sections/delete', { id: other })).status, 200, 'espaços comuns seguem normais');
});

test('editor: o componente é conhecido (não é descartado ao abrir) e fica fora de "Adicionar"', () => {
  const js = fs.readFileSync('public/js/admin-site.js', 'utf8');
  assert.match(js, /catalog: \{ label: 'Catálogo completo', group: 'Sistema'/);
  assert.doesNotMatch(js, /\['Texto', 'Produtos', 'Mídia', 'Ação', 'Página inteira', 'Sistema'\]/);
  const pv = fs.readFileSync('public/js/preview.js', 'utf8');
  assert.doesNotMatch(pv, /Catálogo completo com filtros · parte fixa/);
});
