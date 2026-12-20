// "Título e subtítulo": largura do fundo × largura do texto e espaçamentos. Validação no servidor (só opções
// conhecidas e números dentro de limites, nada de CSS), compatibilidade com títulos antigos e publicação.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { siteRoute } from '../lib/site-routes';
import { componentSchema, headingLayoutSchema } from '../lib/site-schema';
import { publicSections } from '../lib/site';
import { db } from '../lib/db';

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown) {
  const req = new Request('https://loja.test/api/' + path, { method: 'POST', body: JSON.stringify(body) });
  try { const r = await siteRoute(path, 'POST', req, 'admin-1', ok as any, fail as any, async () => {}); return { status: r!.status, body: await r!.json() as any }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? 'Dados inválidos' : e.message } }; }
}
const base = { id: 'h1', span: 'full', align: 'center', animation: 'none', visibility: 'all', startsAt: null, endsAt: null };
const heading = (extra: object = {}) => ({ ...base, type: 'heading', title: 'O novo Apple Watch', subtitle: 'Mais brilho.', size: 'display', ...extra });
const section = (comps: object[]) => ({ name: 'Título', slot: 'topo', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: comps });
const publish = (comps: object[]) => call('admin/site/publish', { working: { sections: [{ id: 'tmp-0', hidden: false, payload: section(comps) }], removed: [] } });

beforeEach(() => { for (const k of Object.keys(store)) store[k].length = 0; });

test('título antigo (sem a nova configuração) continua igual: layout fica nulo', () => {
  const c = componentSchema.parse(heading()) as any;
  assert.equal(c.layout, null);
});

test('configuração completa é aceita, com padrões para o que não foi enviado', () => {
  const c = componentSchema.parse(heading({ layout: { container: 'bleed', content: 'full', padY: 64, gap: 20, mobile: { padX: 20 } } })) as any;
  assert.equal(c.layout.container, 'bleed'); assert.equal(c.layout.content, 'full'); assert.equal(c.layout.customWidth, 960);
  assert.equal(c.layout.padY, 64); assert.equal(c.layout.marginTop, null);
  assert.deepEqual(c.layout.mobile, { marginTop: null, marginBottom: null, padY: null, padX: 20, gap: null });
});

test('recusa opções desconhecidas, números fora dos limites e CSS livre', () => {
  const bad = [
    { container: 'gigante' }, { content: '100vw' }, { customWidth: 4000 }, { customWidth: 100 },
    { padX: 500 }, { padY: -10 }, { gap: 12.5 }, { marginTop: '20px' }, { padX: 'calc(100vw)' },
    { style: 'width:100vw' }, { mobile: { padX: 999 } }, { mobile: { css: 'x' } }
  ];
  for (const layout of bad) assert.equal(headingLayoutSchema.safeParse(layout).success, false, JSON.stringify(layout));
});

test('publicação grava e a loja recebe a configuração; restaurar (null) volta ao original', async () => {
  let r = await publish([heading({ layout: { container: 'custom', customWidth: 1400, content: 'wide', marginBottom: 24 } })]);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  let pub = await publicSections() as any[];
  assert.equal(pub[0].components[0].layout.container, 'custom');
  assert.equal(pub[0].components[0].layout.customWidth, 1400);
  assert.equal(pub[0].components[0].layout.marginBottom, 24);
  r = await call('admin/site/publish', { working: { sections: [{ id: store.siteSection[0].id, hidden: false, payload: section([heading({ layout: null })]) }], removed: [] } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  pub = await publicSections() as any[];
  assert.equal(pub[0].components[0].layout, null);
});

test('publicação com valor inválido é recusada e não altera a loja', async () => {
  const r = await publish([heading({ layout: { container: 'bleed', padX: 9999 } })]);
  assert.equal(r.status, 400);
  assert.equal(store.siteSection.length, 0);
});
