// Holograma 3D: validação no servidor (só opções da lista e números com limites; nada de código, shader ou arquivo
// vindo do painel), compatibilidade e publicação.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { siteRoute } from '../lib/site-routes';
import { componentSchema } from '../lib/site-schema';
import { publicSections } from '../lib/site';
import { db } from '../lib/db';
const { POST } = await import('../app/api/[...path]/route');

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown, user = 'admin-1') {
  const req = new Request('https://loja.test/api/' + path, { method: 'POST', body: JSON.stringify(body) });
  try { const r = await siteRoute(path, 'POST', req, user as any, ok as any, fail as any, async () => {}); return { status: r!.status, body: await r!.json() as any }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? 'Dados inválidos' : e.message } }; }
}
const base = { id: 'h1', span: 'full', align: 'center', animation: 'none', visibility: 'all', startsAt: null, endsAt: null };
const holo = (extra: object = {}) => ({ ...base, type: 'hologram', ...extra });
const section = (comps: object[]) => ({ name: 'Holograma', slot: 'meio', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: comps });
const publish = (comps: object[], id = 'tmp-0') => call('admin/site/publish', { working: { sections: [{ id, hidden: false, payload: section(comps) }], removed: [] } });

beforeEach(() => { for (const k of Object.keys(store)) store[k].length = 0; });

test('holograma mínimo recebe valores iniciais equilibrados e herda as cores da identidade', () => {
  const c = componentSchema.parse(holo()) as any;
  assert.equal(c.model, 'emblem'); assert.equal(c.place, 'center');
  assert.equal(c.color1, ''); assert.equal(c.color2, '');           // vazio = identidade visual
  assert.equal(c.speed, 30); assert.equal(c.height, 460); assert.equal(c.heightMobile, 340);
  assert.equal(c.animate, true); assert.equal(c.play, 'inview'); assert.deepEqual(c.buttons, []);
});

test('aceita a configuração completa, com cor própria e botões com os destinos existentes', () => {
  const c = componentSchema.parse(holo({ title: 'O futuro', accent: 'nas suas mãos', color1: '#3aa0ff', place: 'left', mobileOrder: 'content', mobileSlot: 'last', tilt: -12, direction: 'ccw', particles: 0, animate: false,
    buttons: [{ label: 'Ver catálogo', link: { kind: 'page', page: 'catalogo' } }, { label: 'WhatsApp', style: 'whatsapp', link: { kind: 'whatsapp', text: 'Olá!' } }] })) as any;
  assert.equal(c.color1, '#3aa0ff'); assert.equal(c.buttons.length, 2); assert.equal(c.tilt, -12);
});

test('recusa modelo desconhecido, código, shader, arquivos e números fora dos limites', () => {
  const bad = [
    { model: 'custom' }, { model: '/uploads/x.glb' }, { shader: 'void main(){}' }, { script: 'alert(1)' }, { glb: '/api/media/x' },
    { color1: 'red' }, { color1: 'url(javascript:x)' }, { color2: '#12345' }, { intensity: 500 }, { opacity: 0 }, { size: 120 },
    { height: 5000 }, { heightMobile: 50 }, { speed: -1 }, { tilt: 90 }, { particles: 1000 }, { place: 'top' }, { play: 'eval' },
    { speed: 12.5 }, { buttons: [{ label: 'x', link: { kind: 'url', url: 'javascript:alert(1)' } }] }, { buttons: Array(4).fill({ label: 'x', link: { kind: 'page', page: 'catalogo' } }) }
  ];
  for (const b of bad) assert.equal(componentSchema.safeParse(holo(b)).success, false, JSON.stringify(b));
});

test('publicação grava, a loja recebe os valores e dois hologramas na mesma seção convivem', async () => {
  const r = await publish([holo({ id: 'a', speed: 55, place: 'right', title: 'Um' }), holo({ id: 'b', span: 'half', particles: 0 })]);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const pub = await publicSections() as any[];
  const [a, b] = pub[0].components;
  assert.equal(a.type, 'hologram'); assert.equal(a.speed, 55); assert.equal(a.place, 'right');
  assert.equal(b.particles, 0); assert.equal(b.span, 'half');
});

test('valor inválido é recusado na publicação e não altera a loja', async () => {
  const r = await publish([holo({ intensity: 9999 })]);
  assert.equal(r.status, 400);
  assert.equal(store.siteSection.length, 0);
});

test('só administrador publica (rota real, sem sessão)', async () => {
  const p = new Request('https://loja.test/api/admin/site/publish', { method: 'POST', headers: { origin: 'https://loja.test', 'content-type': 'application/json' }, body: JSON.stringify({ working: { sections: [{ id: 'tmp-0', hidden: false, payload: section([holo()]) }], removed: [] } }) });
  assert.ok([401, 403].includes((await POST(p as any, { params: Promise.resolve({ path: ['admin', 'site', 'publish'] }) })).status));
  assert.equal(store.siteSection.length, 0);
});
