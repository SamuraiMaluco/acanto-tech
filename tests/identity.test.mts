// Central de identidade visual: tokens globais (cores, tipografia, forma), temas salvos, campanhas programadas,
// restauração da anterior, permissões e compatibilidade. Código real de site-schema.ts, site-routes.ts e da rota.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
import { siteRoute, THEMES_KEY } from '../lib/site-routes';
import { identitySchema, themesSchema, activeThemeIdentity } from '../lib/site-schema';
import { settingsSchema, publicSettings, SETTINGS_KEY } from '../lib/commerce';
import { db } from '../lib/db';
const { GET, POST } = await import('../app/api/[...path]/route');

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown, method = 'POST') {
  const req = new Request('https://loja.test/api/' + path, method === 'GET' ? {} : { method, body: JSON.stringify(body) });
  try { const r = await siteRoute(path, method, req, 'admin-1', ok as any, fail as any, async () => {}); return { status: r!.status, body: await r!.json() as any }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos') : e.message } }; }
}
const publish = (settings: object) => call('admin/site/publish', { working: { sections: [], removed: [], settings } });
const settings = () => settingsSchema.parse(JSON.parse(store.siteSetting.find((x: any) => x.key === SETTINGS_KEY)?.value || '{}')) as any;
const catalog = async () => (await (await GET(new Request('https://loja.test/api/catalog') as any, { params: Promise.resolve({ path: ['catalog'] }) })).json()) as any;
const IDA = { colors: { bg: '#f5f5f7', text: '#111114', price: '#b00020' }, type: { body: 'inter', heading: 'bebas-neue', menu: 'montserrat', headCase: 'upper' }, shape: { radiusCard: 8, radiusButton: 6, buttonStyle: 'outline', sectionGap: 96, maxWidth: 1320 } };
const iso = (d: number) => new Date(Date.now() + d * 3600e3).toISOString();

beforeEach(() => { for (const k of Object.keys(store)) store[k].length = 0; });

test('compatibilidade: sem identidade, a loja continua com a aparência original (nada é forçado)', () => {
  assert.equal((settingsSchema.parse({}) as any).identity, null);
  const p = identitySchema.parse({});
  assert.deepEqual(p.colors, {}); assert.deepEqual(p.shape, {}); assert.equal(p.type.body, 'system'); assert.equal(p.type.heading, 'inherit');
  assert.equal((publicSettings(settingsSchema.parse({}) as any, false) as any).identity, null);
});

test('segurança: só cores #rrggbb, fontes da biblioteca e números com limite; campos extras recusados', () => {
  assert.ok(identitySchema.safeParse(IDA).success);
  for (const bad of [{ colors: { bg: 'red' } }, { colors: { bg: '#000;background:url(x)' } }, { colors: { photo: '#000000' } }, { colors: { css: '#000000' } }, { type: { body: 'Arial' } },
    { type: { heading: 'inter;}' } }, { type: { baseSize: 30 } }, { shape: { radiusCard: 200 } }, { shape: { maxWidth: 99999 } }, { shape: { buttonStyle: 'neon' } }, { shape: { transition: -1 } }, { html: '<b>' }])
    assert.ok(!identitySchema.safeParse(bad).success, JSON.stringify(bad));
});

test('publicar: cores e fontes globais chegam à loja; a anterior fica guardada para restaurar; null volta ao original', async () => {
  let r = await publish({ identity: IDA }); assert.equal(r.status, 200, JSON.stringify(r.body));
  let cat = await catalog();
  assert.equal(cat.settings.identity.colors.price, '#b00020'); assert.equal(cat.settings.identity.type.heading, 'bebas-neue'); assert.equal(cat.settings.identityPrev, undefined, 'anterior não vai para o público');
  const IDB = { ...IDA, colors: { ...IDA.colors, price: '#0a7a2f' } };
  r = await publish({ identity: IDB }); assert.equal(r.status, 200);
  assert.equal(settings().identityPrev.colors.price, '#b00020', 'a publicada anterior é guardada');
  const t = await call('admin/themes', undefined, 'GET'); assert.equal(t.body.prev.colors.price, '#b00020');
  r = await publish({ identity: null }); assert.equal(r.status, 200);
  cat = await catalog(); assert.equal(cat.settings.identity, null, 'restaurar a identidade original');
  r = await publish({ identity: { colors: { bg: 'blue' } } }); assert.equal(r.status, 400); assert.match(r.body.error, /Identidade visual/);
});

test('rascunho: salvar a identidade no editor não muda a loja publicada', async () => {
  await publish({ identity: IDA });
  const d = await call('admin/site/editor', { working: { sections: [], removed: [], settings: { identity: { colors: { bg: '#123456' } } } } });
  assert.equal(d.status, 200, JSON.stringify(d.body));
  assert.equal((await catalog()).settings.identity.colors.bg, '#f5f5f7');
});

test('temas: criar, duplicar, renomear, excluir; nomes únicos; campanha só com tema existente e sem sobreposição', async () => {
  const th = (id: string, name: string, identity: object = IDA) => ({ id, name, identity, createdAt: new Date().toISOString() });
  let r = await call('admin/themes', { themes: [th('t1', 'Black Friday'), th('t2', 'Natal', { colors: { primary: '#d4af37' } })], schedules: [] });
  assert.equal(r.status, 200); assert.equal(r.body.themes.length, 2);
  r = await call('admin/themes', { themes: [th('t1', 'Black Friday'), th('t3', 'black friday')], schedules: [] }); assert.equal(r.status, 400, 'nome repetido');
  r = await call('admin/themes', { themes: [th('t1', 'BF')], schedules: [{ id: 's1', themeId: 'zz', startsAt: iso(1), endsAt: iso(2) }] }); assert.equal(r.status, 400, 'tema inexistente');
  r = await call('admin/themes', { themes: [th('t1', 'BF')], schedules: [{ id: 's1', themeId: 't1', startsAt: iso(5), endsAt: iso(2) }] }); assert.equal(r.status, 400, 'período invertido');
  r = await call('admin/themes', { themes: [th('t1', 'BF')], schedules: [{ id: 's1', themeId: 't1', startsAt: iso(1), endsAt: iso(5) }, { id: 's2', themeId: 't1', startsAt: iso(3), endsAt: iso(8) }] }); assert.equal(r.status, 400, 'sobreposição');
  r = await call('admin/themes', { themes: [th('t1', 'BF', { colors: { bg: 'url(x)' } })], schedules: [] }); assert.equal(r.status, 400, 'identidade do tema validada');
  const g = await call('admin/themes', undefined, 'GET'); assert.deepEqual(g.body.themes.map((x: any) => x.name), ['Black Friday', 'Natal']);
});

test('campanha de tema: vale só no período e a loja volta sozinha para a identidade publicada', async () => {
  await publish({ identity: IDA });
  const theme = { id: 'bf', name: 'Black Friday', identity: { colors: { primary: '#ff3b30', bg: '#000000' } }, createdAt: new Date().toISOString() };
  await call('admin/themes', { themes: [theme], schedules: [{ id: 'c1', themeId: 'bf', name: 'BF', startsAt: iso(-1), endsAt: iso(1) }] });
  let cat = await catalog();
  assert.equal(cat.settings.identity.colors.primary, '#ff3b30'); assert.equal(cat.settings.identityCampaign, true);
  assert.equal(settings().identity.colors.price, '#b00020', 'identidade publicada intocada durante a campanha');
  await call('admin/themes', { themes: [theme], schedules: [{ id: 'c1', themeId: 'bf', name: 'BF', startsAt: iso(-3), endsAt: iso(-1) }] });
  cat = await catalog(); assert.equal(cat.settings.identity.colors.price, '#b00020', 'terminou: volta a publicada'); assert.equal(cat.settings.identityCampaign, undefined);
  const t = themesSchema.parse({ themes: [theme], schedules: [{ id: 'c', themeId: 'bf', startsAt: iso(2), endsAt: iso(4) }] });
  assert.equal(activeThemeIdentity(t), null, 'antes do início: nada');
});

test('permissões: temas e publicação exigem administrador', async () => {
  const req = (method: string, body?: unknown) => new Request('https://loja.test/api/admin/themes', method === 'GET' ? {} : { method, headers: { origin: 'https://loja.test', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const ctx = { params: Promise.resolve({ path: ['admin', 'themes'] }) };
  assert.ok([401, 403].includes((await GET(req('GET') as any, ctx)).status));
  assert.ok([401, 403].includes((await POST(req('POST', { themes: [], schedules: [] }) as any, ctx)).status));
  const p = new Request('https://loja.test/api/admin/site/publish', { method: 'POST', headers: { origin: 'https://loja.test', 'content-type': 'application/json' }, body: JSON.stringify({ working: { sections: [], removed: [], settings: { identity: IDA } } }) });
  assert.ok([401, 403].includes((await POST(p as any, { params: Promise.resolve({ path: ['admin', 'site', 'publish'] }) })).status));
});
